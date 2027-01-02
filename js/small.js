// Going small: what the keys and the mouse do down there, where the camera goes, and the few words on the screen.
import { byFinger } from './screen.js';
import { words } from './words.js';
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, letter, pressing } from './util.js';
import { WalkerView, crown } from './view/walkerView.js';
import {
  canShrink,
  shrink,
  growBack,
  getOn,
  getOff,
  bellow,
  beside,
  humTo,
  beadsOf,
  hasBead,
  beadCount,
  startHide,
  BEADS,
} from './sim/small.js';
import { callCreature, bulk } from './sim/creature.js';
import { folkThought } from './sim/village.js';
import { HANDWEAR, SLOTS, earned, putOn, wears } from './sim/handwear.js';
import { ASKS, ASK_IDS, snap } from './sim/snaps.js';
import { WILD, WILD_IDS } from './sim/unmade.js';
import { HELLO } from './shaper.js';
import { SMALL_TALK, smallTalk } from './smalltalk.js';
import { TITANS } from './sim/titans.js';
import { RIVALS } from './sim/rivals.js';
import { album, bookOf, keep } from './album.js';

const $ = (s, r = document) => r.querySelector(s),
  esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const SMALL_HTML = `<div id="small" hidden><header class="panel"><b class="where"></b><span class="beads"></span></header><div class="count" hidden><p>No peeking!</p><b></b></div><section class="game panel" hidden></section><section class="chat panel" hidden></section><section class="bits panel" hidden></section><b class="tee panel" hidden>Hee hee!</b><figure class="photo" data-s="photo" hidden></figure>
  <footer><div class="keys panel"></div><button class="big go" data-s="out">Grow back <kbd>X</kbd></button></footer></div>`;

export class Small {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
    this.on = false;
    this.keys = new Set();
    this.ptr = null;
    this.cam = { yaw: 0, pitch: 0.24, dist: 6, d: 6, x: 0, y: 0, z: 0 };
    this.k = 1;
    this.t = 0;
  }
  get w() {
    return this.g.world;
  }
  get ready() {
    return !!this.w && canShrink(this.w);
  }
  hook() {
    $('#smallbtn').onclick = () => this.enter();
    // A finger kept on Hop holds on to the air, the way the space bar does.
    const keys = $('#small .keys');
    keys.onpointerdown = (e) => {
      this.held = !!e.target.closest('[data-s=hop]');
    };
    keys.onpointerup =
      keys.onpointercancel =
      keys.onpointerleave =
        () => {
          this.held = false;
        };
    const el = $('#small');
    el.onclick = (e) => {
      const b = e.target.closest('[data-s]');
      if (b) this.act(b.dataset.s, b.dataset.v);
    };
    const c = $('#scene');
    c.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.drag(e));
    addEventListener('pointerup', (e) => this.lift(e));
    addEventListener('pointercancel', (e) => this.lift(e));
    c.addEventListener('wheel', (e) => {
      if (this.on) this.cam.dist = clamp(this.cam.dist * Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), 2.6, 15);
    });
    addEventListener('resize', () => {
      if (this.on) this.foot();
    });
    addEventListener('blur', () => {
      this.keys.clear();
      this.ptr = null;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
  }
  // Gets the walking hand ready in a quiet moment, so the first time small doesn't stall.
  prepare() {
    clearTimeout(this.soon);
    if (this.body) return;
    this.soon = setTimeout(() => {
      const g = this.g;
      if (!g.playing || g.sailing || this.body || this.on) return;
      this.body = new WalkerView(g.view.scene);
      g.renderer.compileAsync(this.body.g, g.view.camera, g.view.scene).catch(() => {});
    }, 6000);
  }
  listen(w) {
    w.on('small', (e) => {
      if (this.g.world === w) this.news(e);
    });
  }

  enter(at) {
    const g = this.g,
      w = this.w;
    if (this.on || !g.playing || g.paused || g.sailing || (w.s.won && !w.s.won.seen)) return;
    if (!this.ready)
      return this.ui.toast(
        w.s.tussle || w.s.trial ? 'Finish this first.' : 'Finish your first lessons, and then you can go small.',
        'plain',
        'reply',
      );
    const C = g.controls,
      p = at || (C.ground && C.mouse.inside && C.mouse.onLand !== false ? C.ground : C.cam.focus);
    C.cancel();
    C.setCasting(false);
    this.ui.closeMind();
    this.ui.shaper.putBack?.();
    C.chase = null;
    this.shut();
    const first = !w.s.tiny.been; // each game gets told how to walk, not each computer
    if (!shrink(w, p.x, p.z)) return;
    const m = w.small,
      v = g.view.camera;
    this.body ||= new WalkerView(g.view.scene);
    this.on = true;
    this.k = 0;
    this.from = { p: v.position.clone(), q: v.quaternion.clone() };
    Object.assign(this.cam, { yaw: m.ry + Math.PI, pitch: 0.13, dist: 6, d: 6, x: m.x, y: m.y + 1.1, z: m.z });
    this.from.round = this.detour(this.from.p, m);
    this.keys.clear();
    this.ptr = null;
    this.said = null;
    document.body.classList.add('gosmall');
    g.view.noAim();
    g.view.own?.ghost(null);
    $('#small').hidden = false;
    $('#small .chat').hidden = $('#small .game').hidden = $('#small .count').hidden = true;
    g.sound('whoosh');
    this.line = '';
    this.had = earned(w.s);
    this.fitting = false;
    $('#small .bits').hidden = $('#small .photo').hidden = true;
    this.draw();
    document.activeElement?.blur?.();
    if (first) {
      this.say(
        'You',
        `${byFinger() ? 'Hold a finger on the ground to walk that way, or farther off to run.' : 'Walk with W A S D, or hold the mouse on the ground.'} Drag to look around. Walk up to people to talk to them, and to ${w.s.creature.name} to climb on.`,
        12,
      );
    }
  }
  // On the way down the camera goes round your creature, not through it. Returns how far to swing out, and to which side.
  detour(a, m) {
    const c = this.w.s.creature,
      big = c.size * (c.big || 1),
      R = 1.9 * big + 1.5,
      bx = m.x + Math.sin(this.cam.yaw) * 6 - a.x,
      bz = m.z + Math.cos(this.cam.yaw) * 6 - a.z,
      L = Math.hypot(bx, bz) || 1,
      f = ((c.x - a.x) * bx + (c.z - a.z) * bz) / (L * L),
      off = ((c.x - a.x) * bz - (c.z - a.z) * bx) / L; // how far it stands to one side of the way
    if (f < 0.05 || f > 1.05 || Math.abs(off) > R || a.y + (m.y + 2 - a.y) * f > c.y + 3.6 * big) return null;
    const k = (off > 0 ? off - R : off + R) / Math.max(0.5, Math.sin(Math.PI * clamp(f))) / L;
    return { x: bz * k, z: -bx * k };
  }
  leave() {
    const G = this.w?.small?.game;
    if (this.on && G && !G.done && !(this.sure > this.t)) {
      this.sure = this.t + 5;
      this.ui.toast('That ends the game of hide and seek. Press X again if you’re sure.', 'plain', 'reply');
      return;
    }
    if (this.on && this.w.small) growBack(this.w);
    else this.gone();
  }
  gone(at) {
    // big again, looking down at where you were
    if (!this.on) return;
    this.on = false;
    this.body?.hide();
    document.body.classList.remove('gosmall', 'bagged');
    this.shut();
    $('#small').hidden = true;
    const C = this.g.controls,
      cam = this.g.view.camera;
    C.chase = null;
    this.g.view.clip = null;
    this.g.view.small = false;
    if (at) {
      C.follow = false;
      Object.assign(C.want, { x: at.x, z: at.z, dist: 30, yaw: this.cam.yaw, pitch: 0.62 });
      // From where your eyes are now, and gently. The wide view down here narrows again on the way up (controls.js).
      Object.assign(C.cam, { dist: this.cam.d * 1.25, yaw: this.cam.yaw, pitch: this.cam.pitch });
      C.cam.focus.set(at.x, this.w.h(at.x, at.z) + 1.1, at.z);
      C.lift = 0;
      C.soft = 1;
      this.g.sound('whoosh');
    } else {
      cam.fov = 46;
      cam.updateProjectionMatrix();
    }
  }
  reset() {
    if (this.w) this.w.small = null;
    this.gone();
  }

  // ---- hands on
  key(e) {
    if (!this.on) {
      if (
        letter(e) === 'x' &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !this.g.paused &&
        this.ready &&
        !this.g.controls.casting
      ) {
        this.enter();
        return true;
      }
      return false;
    }
    if (this.g.paused || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (pressing(e)) return true;
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    this.keys.add(e.code);
    this.g.wake();
    if (e.repeat) return true;
    const L = letter(e);
    if (e.code === 'Escape' || L === 'x') {
      if (this.fitting) this.bits(false);
      else if (!$('#small .photo').hidden && e.code === 'Escape') this.photoT = 0;
      else if (!$('#small .chat').hidden && this.ask) this.shut();
      else this.leave();
    } else if (e.code === 'Space') this.w.small.hop = true;
    else if (L === 'e' || e.code === 'Enter') this.act('use');
    else if (L === 'f') this.act('ride');
    else if (L === 'n') this.act('hum');
    else if (L === 'c') this.act('call');
    else if (L === 'r') this.act('roar');
    else if (L === 'y' && this.ask) this.act('yes');
    else if (L === 'p') this.act('snap');
    else if (L === 'b') this.act('bits');
    return true;
  }
  down(e) {
    if (!this.on || this.g.paused) return;
    this.g.wake();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    this.ptr = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      x0: e.clientX,
      y0: e.clientY,
      t: 0,
      look: e.button !== 0,
      go: false,
    };
  }
  drag(e) {
    const p = this.ptr;
    if (!this.on || !p || e.pointerId !== p.id) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (!p.go && Math.hypot(p.x - p.x0, p.y - p.y0) > 7) p.look = true;
    if (p.look) {
      if (this.fitting) this.spin = (this.spin || 0) - dx * 0.009;
      this.cam.yaw -= dx * 0.0062;
      this.cam.pitch = clamp(this.cam.pitch + dy * 0.0045, -0.42, 1.25);
      this.free = 1.6;
    }
  }
  lift(e) {
    const p = this.ptr;
    if (!p || e.pointerId !== p.id) return;
    if (this.on && !p.look && !p.go && p.t < 0.25) this.poke(p);
    this.ptr = null;
  }
  // A quick click: on whatever is close, if that's where you clicked. Otherwise walk there.
  poke(p) {
    const m = this.w.small,
      n = m.near;
    if (n) {
      const s = this.g.onScreen(n.x, this.w.h(n.x, n.z) + 1, n.z);
      if (s && Math.hypot(s.x - p.x, s.y - p.y) < 170) return this.act('use');
    }
    const q = this.spot(p);
    if (q) this.to = { ...q, t: 6 };
  }
  spot(p) {
    const C = this.g.controls,
      r = C.aim(p.x, p.y),
      w = this.w;
    let y = this.w.small.y;
    for (let i = 0; i < 4; i++) {
      const t = (y - r.origin.y) / (r.direction.y || -1e-6);
      if (t < 0 || t > 90) return i ? null : { x: r.origin.x + r.direction.x * 40, z: r.origin.z + r.direction.z * 40 };
      const x = r.origin.x + r.direction.x * t,
        z = r.origin.z + r.direction.z * t;
      y = Math.max(0, w.h(x, z));
      if (i === 3) return { x, z };
    }
    return null;
  }

  act(k, v) {
    const g = this.g,
      w = this.w,
      m = w.small,
      c = w.s.creature;
    if (!m) return;
    if (k === 'out') return this.leave();
    if (k === 'hop') {
      m.hop = true;
      return;
    }
    if (k === 'roar') {
      if (m.ride) bellow(w);
      return;
    }
    if (k === 'hum') {
      const no = humTo(w);
      if (!no) {
        g.sound('lullaby');
        this.body.hello();
        this.watch = 3.2;
        return;
      }
      if (no === 'far' && (m.ride || m.game || w.s.creature.anim === 'sleep')) return;
      this.ui.toast(
        {
          far: `${w.s.creature.name} is too far away to hear. Call it over (C), then hum.`,
          hungry: `${w.s.creature.name} is too hungry to sleep. Grow back (X) and find it something to eat, then try again.`,
          cross: `${w.s.creature.name} is too cross to sleep. Give it a minute.`,
          busy: 'This isn’t the time for a nap.',
        }[no],
        'plain',
      );
      return;
    }
    if (k === 'call') {
      if (m.ride || m.game) return;
      callCreature(w, m.x, m.z);
      g.sound('call');
      this.body.hello();
      return;
    }
    if (k === 'shut') return this.shut();
    if (k === 'hold') return this.hold(v);
    if (k === 'photo') {
      this.photoT = 9;
      this.photoUp = -4;
      return;
    }
    if (k === 'snap') {
      if (!this.fitting) this.want = true;
      return;
    }
    if (k === 'bits') return this.bits(!this.fitting);
    if (k === 'wear') {
      if (putOn(w.s, v)) {
        g.sound(wears(w.s, v) ? 'grab' : 'tick');
        this.body.nod = 1;
        this.bits(true);
      }
      return;
    }
    if (k === 'yes') {
      const a = this.ask;
      this.shut();
      if (a) startHide(w, a);
      return;
    }
    if (k === 'ride' && !m.ride && beside(w, m)) {
      this.bits(false);
      getOn(w);
      return;
    }
    if (k !== 'use') return;
    if (m.ride) return getOff(w);
    const n = m.near;
    if (!n) return;
    if (n.k === 'dream') {
      this.bits(false);
      this.shut();
      return this.ui.dream.enter();
    }
    if (n.k === 'ride') {
      this.bits(false);
      getOn(w);
      return;
    }
    if (SMALL_TALK[n.k]) {
      m.ry = Math.atan2(n.x - m.x, n.z - m.z);
      this.body.hello();
      const T = w.s.titan,
        R = w.s.rival,
        [who, L] = smallTalk(n, T, R);
      g.sound(n.k === 'pet' ? 'hello' : 'giggle', { rate: n.k === 'giant' ? 0.45 : 0.8, v: 0.8 });
      this.spoke = ((this.spoke || 0) + 1) % 60;
      this.say(who, L[this.spoke % L.length].replaceAll('{n}', w.s.creature.name), 8);
      return;
    }
    if (n.k === 'little') {
      m.ry = Math.atan2(n.x - m.x, n.z - m.z);
      this.body.hello();
      return this.say(...this.ui.little.chat(n), 7);
    }
    if (n.k === 'wild') {
      g.view.own.joy(n.id);
      m.ry = Math.atan2(n.x - m.x, n.z - m.z);
      this.body.hello();
      w.fx('hearts', n.x, n.z, { y: n.y + 1.6 });
      g.sound(['giggle', 'boing', 'hello', 'plink'][WILD_IDS.indexOf(n.id) % 4]);
      this.say(WILD[n.id].name, HELLO[n.id] || '…', 6);
      return;
    }
    const f = n.f,
      T = Math.atan2(m.x - f.x, m.z - f.z);
    f.ry = T;
    m.ry = T + Math.PI;
    this.body.hello();
    this.body.nod = 1;
    this.talk(f);
  }
  // Somebody has something to say, and some of them want a game.
  talk(f) {
    const w = this.w,
      s = w.s,
      v = s.villages.find((o) => o.id === f.vid),
      scared = s.god.align < -0.35,
      game = !w.small.game && f.st !== 'flee' && !f.lost && !scared;
    let t = folkThought(w, f);
    g_say(this.g, f);
    const again = this.said === f.id;
    this.said = f.id;
    if (again || t === 'Hmm.' || t === 'Lovely day.') t = pickLine(s, f, w);
    this.say(f.name, t, 7, game ? v : null);
  }
  say(who, text, sec = 5, v) {
    const el = $('#small .chat');
    this.ask = v?.id || null;
    el.innerHTML = `<h2>${esc(who)}</h2><p>${esc(words(text))}</p>${v ? `<div class="row"><button class="big go" data-s="yes">Play hide and seek <kbd>Y</kbd></button></div>` : ''}`;
    el.hidden = false;
    this.chatT = sec;
  }
  shut() {
    $('#small .chat').hidden = true;
    this.ask = null;
    this.chatT = 0;
  }

  news(e) {
    const g = this.g,
      w = this.w,
      c = w.s.creature,
      me = c?.name,
      say = (t, k) => this.ui.toast(t, k);
    if (e.st === 'out') {
      this.gone(e);
      this.ui.helpers.say('smallBack');
    } else if (e.st === 'hum') g.sound('sprout', { x: e.x, z: e.z, v: 0.5 + e.near * 1.3 });
    else if (e.st === 'bead') {
      g.sound(e.n === BEADS ? 'medal' : 'ding');
      say(
        e.n === BEADS
          ? `That’s all ${BEADS} beads on ${w.isle.name}!`
          : e.all === 1
            ? 'A lost bead! There are seven on every island. They hum when you’re close.'
            : `A bead! ${e.n} of ${BEADS} on ${w.isle.name}.`,
        'good',
      );
      this.line = '';
      this.fresh();
    } else if (e.st === 'on') {
      this.cam.pitch = 0.42;
      say(`You’re riding ${me}! Steer with W A S D.`, 'good');
    } else if (e.st === 'weary') say(`${me} is ${e.why}, so this is as fast as it goes.`, 'plain');
    else if (e.st === 'thump') {
      this.shake = clamp(0.1 + e.b * 0.08, 0.1, 0.55);
      g.view.thump = { x: e.x, z: e.z, r: 6 + e.b * 3, t: 0 };
    } else if (e.st === 'nowhere')
      this.ui.toast('There’s nothing to hide behind here. Try another village.', 'plain', 'reply');
    else if (e.st === 'count') {
      this.pals = e;
      $('#small .count').hidden = false;
      this.shut();
    } else if (e.st === 'seek') {
      $('#small .count').hidden = true;
      g.sound('call');
      if (e && w.small.game.pet) say(`${me} is hiding too.`, 'plain');
    } else if (e.st === 'edge')
      say(
        e.ride ? `${me} won’t go any deeper than this.` : 'That’s as far as it goes. After this it’s only sea.',
        'plain',
      );
    else if (e.st === 'giggle') {
      g.sound('giggle', { x: e.x, z: e.z, v: 1.5 });
      if (e.stuck) this.tee = { x: e.x, y: e.y + 1.9, z: e.z, t: 1.9 };
    } else if (e.st === 'found') {
      g.sound(e.pet ? 'hello' : 'giggle');
      g.sound('ding');
      if (e.pet) say(`You found ${me}! It can’t think how.`, 'good');
    } else if (e.st === 'won') {
      g.sound('medal');
      g.sound('cheer');
      say(`You found everybody in ${clock(e.t)}!${e.best && !e.first ? ' That’s your best yet here.' : ''}`, 'good');
      this.fresh();
    } else if (e.st === 'left')
      say('You went home in the middle of the game. They’re still hiding, probably.', 'plain');
  }

  // ---- every frame, in place of the big hand's controls
  update(dt) {
    const g = this.g,
      w = this.w,
      m = w.small,
      K = this.keys,
      q = this.cam,
      v = g.view.camera;
    if (!m) {
      this.gone();
      return;
    }
    this.t += dt;
    this.k = Math.min(1, this.k + dt / 1.1);
    const P = this.ptr;
    this.ui.little.meet(m);
    if (w.s.isle === 'own' && !m.ride && !m.near)
      for (const [id, b] of g.view.own?.wild || [])
        if (Math.hypot(b.x - m.x, b.z - m.z) < 2.6) {
          m.near = { k: 'wild', id, x: b.x, z: b.z, y: b.y || w.h(b.x, b.z) };
          break;
        } // somebody who lives here
    const c = w.s.creature,
      big = m.ride ? bulk(c) : 0;
    // Which way to go, seen from the camera.
    let f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0),
      s = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0),
      gx = -(Math.sin(q.yaw) * f - Math.cos(q.yaw) * s),
      gz = -(Math.cos(q.yaw) * f + Math.sin(q.yaw) * s),
      run = K.has('ShiftLeft') || K.has('ShiftRight');
    if (f || s) this.to = null;
    if (P && !P.look) {
      P.t += dt;
      if (P.t > 0.22) P.go = true;
      if (P.go) {
        const a = this.spot(P);
        if (a) {
          const dx = a.x - m.x,
            dz = a.z - m.z,
            d = Math.hypot(dx, dz);
          if (d > 0.5) {
            gx = dx / d;
            gz = dz / d;
            run = d > (m.ride ? 16 : 7);
          }
        }
        this.to = null;
      }
    }
    if (this.to) {
      const dx = this.to.x - m.x,
        dz = this.to.z - m.z,
        d = Math.hypot(dx, dz);
      this.to.t -= dt;
      if (d < 0.6 + big || this.to.t < 0) this.to = null;
      else {
        gx = dx / d;
        gz = dz / d;
        run = d > 9;
      }
    }
    if (this.k < 0.75 || (m.game && m.game.t < 0)) gx = gz = 0;
    if (this.fitting && Math.hypot(gx, gz) > 0.01) this.bits(false);
    const n = Math.hypot(gx, gz),
      hold = K.has('Space') || !!this.held;
    m.go = n > 0.01 ? { x: gx / Math.max(1, n), z: gz / Math.max(1, n), run, hold } : { x: 0, z: 0, run: false, hold };
    const turn = K.has('KeyQ') ? 1 : 0;
    if (turn) {
      q.yaw += dt * 2;
      this.free = 1;
    }
    // The camera swings round behind you as you walk, unless you've just turned it yourself.
    this.free = Math.max(0, (this.free || 0) - dt);
    if (n > 0.01 && !this.free && !P?.go) {
      const back = m.ry + Math.PI,
        off = Math.atan2(Math.sin(back - q.yaw), Math.cos(back - q.yaw));
      if (Math.abs(off) < 2.5) q.yaw += off * Math.min(1, dt * (m.ride ? 1 : 1.25));
    }
    if ((this.watch = Math.max(0, (this.watch || 0) - dt)) > 0 && (n > 0.01 || P)) this.watch = 0;
    if (this.fitting) {
      q.yaw = dampAngle(q.yaw, m.ry + 0.35 + (this.spin || 0), 9, dt);
      q.pitch = damp(q.pitch, 0.1, 5, dt);
      this.free = 1;
    }
    const tall = m.ride ? big * 2.35 + 0.6 : 1.15,
      want = this.fitting ? 3.1 : m.ride ? q.dist * 0.6 + big * 2.6 : q.dist;
    q.x = damp(q.x, m.x, 14, dt);
    q.z = damp(q.z, m.z, 14, dt);
    q.y = damp(q.y, (m.ride ? c.y : m.y) + tall, m.up ? 5 : 10, dt);
    const free = this.room(q, want);
    q.d = free < q.d ? damp(q.d, free, 18, dt) : damp(q.d, free, 3, dt);
    const cp = Math.cos(q.pitch),
      at = (this.at ||= new THREE.Vector3());
    this.shake = Math.max(0, (this.shake || 0) - dt * 1.4);
    const sh = g.controls.calm ? 0 : this.shake * Math.sin(this.t * 60);
    at.set(q.x + Math.sin(q.yaw) * cp * q.d, q.y + Math.sin(q.pitch) * q.d + sh, q.z + Math.cos(q.yaw) * cp * q.d);
    at.y = Math.max(at.y, Math.max(0, w.h(at.x, at.z)) + 0.55);
    const over = m.ride || this.fitting ? 0 : Math.max(0, 3.6 - q.d) * 0.42;
    at.y += over;
    /* pushed in close, it looks over the top of you */ v.position.copy(at);
    const aside = (this.aside = damp(this.aside || 0, this.fitting && innerWidth > 800 ? 1 : 0, 6, dt));
    v.lookAt(
      q.x + Math.cos(q.yaw) * aside * 0.85,
      q.y + 0.25 + over * 0.38 - aside * 0.2,
      q.z - Math.sin(q.yaw) * aside * 0.85,
    );
    // Just hummed to it: step back far enough to see its face as it nods off, however big it is.
    const doze = (this.doze = damp(this.doze || 0, this.watch > 0 ? 1 : 0, this.watch > 0 ? 3.2 : 4, dt));
    if (doze > 0.004) {
      const S = c.size,
        ry = c.ry || 0,
        off = Math.sin(Math.atan2(m.x - c.x, m.z - c.z) - ry) < 0 ? -0.65 : 0.65,
        d = S * 3.5 + 7.5,
        E = (this.ev ||= new THREE.Vector3()).set(c.x + Math.sin(ry + off) * d, 0, c.z + Math.cos(ry + off) * d);
      E.y = Math.max(w.h(E.x, E.z) + 1, c.y + S * 1.15 + 1.2);
      const e = doze * doze * (3 - 2 * doze),
        A = (this.qa ||= new THREE.Quaternion()).copy(v.quaternion);
      v.position.lerp(E, e);
      v.lookAt(c.x + Math.sin(ry) * S * 0.5, c.y + S * 0.75, c.z + Math.cos(ry) * S * 0.5);
      A.slerp(v.quaternion, e);
      v.quaternion.copy(A);
    }
    const fov = lerp(46, 58, this.k);
    if (this.k < 1) {
      const e = this.k * this.k * (3 - 2 * this.k);
      v.position.lerpVectors(this.from.p, at, e);
      const R = this.from.round,
        out = Math.sin(Math.PI * e);
      if (R) {
        v.position.x += R.x * out;
        v.position.z += R.z * out;
      }
      const to = (this.q2 ||= new THREE.Quaternion()).copy(v.quaternion);
      v.quaternion.copy(this.from.q).slerp(to, e);
    }
    if (v.fov !== fov) {
      v.fov = fov;
      v.updateProjectionMatrix();
    }
    v.updateMatrixWorld();
    // The rest of the game sees a camera like any other, close to the ground.
    const C = g.controls.cam;
    C.focus.set(m.x, m.y, m.z);
    C.dist = m.ride ? 26 + big * 3 : 24;
    C.yaw = q.yaw;
    C.pitch = 0.5;
    g.view.small = true;
    const by =
      Math.hypot(v.position.x - c.x, v.position.y - c.y - 1.7 * c.size, v.position.z - c.z) < 2.3 * c.size + 1.5;
    g.view.veil =
      (this.k < 1 && by && !m.ride) ||
      (!m.ride && this.k > 0.5 && !(this.watch > 0) && doze < 0.3 && this.blocked(v.position, q, c));
    g.view.clip = { x: v.position.x, y: v.position.y, z: v.position.z, fx: q.x, fy: q.y, fz: q.z };
    if ((this.photoT = (this.photoT || 0) - dt) < 0 && !$('#small .photo').hidden) $('#small .photo').hidden = true;
    if (this.photoT > 0) {
      this.photoUp += dt;
      $('#small .photo').classList.toggle('aside', this.photoUp > (n > 0.01 ? 0.9 : 3));
    }
    if ((this.chatT = (this.chatT || 0) - dt) < 0 && !$('#small .chat').hidden) this.shut();
    this.pads(dt, m);
    this.hint(dt);
    this.mention(dt);
    this.draw();
  }
  // When you've been looking for a while, a giggle shows where it came from, even off the edge of the screen.
  hint(dt) {
    const T = this.tee,
      el = $('#small .tee');
    if (!T || (T.t -= dt) < 0 || !this.w.small?.game || this.w.small.game.done) {
      this.tee = null;
      el.hidden = true;
      return;
    }
    const cam = this.g.view.camera,
      v = (this.tv ||= new THREE.Vector3()).set(T.x, T.y, T.z).applyMatrix4(cam.matrixWorldInverse),
      behind = v.z > -0.1;
    v.applyMatrix4(cam.projectionMatrix);
    let x = behind ? (v.x > 0 ? -2 : 2) : v.x,
      y = behind ? 0 : v.y;
    el.hidden = false;
    const W = el.offsetWidth / 2 + 12;
    x = clamp(((x + 1) / 2) * innerWidth, W, innerWidth - W);
    y = clamp(((1 - y) / 2) * innerHeight, 70, innerHeight - 150);
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%)`;
  }
  // Things worth saying while you're down here: everybody's gone to bed, or somebody's starving.
  mention(dt) {
    if (this.w.small.near?.k === 'dream') this.ui.dream.prepare();
    if ((this.earIn = (this.earIn || 0) - dt) > 0) return;
    this.earIn = 1;
    const w = this.w,
      m = w.small,
      c = w.s.creature,
      dark = w.night > 0.6;
    if (dark && this.wasDark === false && !m.game && w.s.villages.some((v) => Math.hypot(v.x - m.x, v.z - m.z) < 30))
      this.ui.toast('It’s getting late. Everybody’s going in to bed.', 'plain');
    this.wasDark = dark;
    if (c.hunger > 0.88 && !m.ride && !(this.fedUp > this.t)) {
      this.fedUp = this.t + 150;
      this.ui.toast(`${c.name} is very hungry. Grow back when you can, and find it something to eat.`, 'plain');
    }
  }
  // After the island has been posed: put the walker in it.
  pose(dt) {
    const m = this.w?.small;
    if (!this.on || !m) return;
    const cv = this.g.view.creature;
    let seat = null;
    if (m.ride && cv) {
      const h = cv.b.head;
      h.updateWorldMatrix(true, false);
      const S = (this.seat ||= { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() });
      h.matrixWorld.decompose(S.p, S.q, S.s);
      crown(cv, S.p, this.w.s.creature.wear?.head);
      S.q.setFromAxisAngle(UP, this.w.s.creature.ry);
      S.k = 1 + 0.22 * Math.max(0, S.s.y - 1);
      seat = S;
    }
    this.body.update(dt, m, { align: this.w.s.god.align, seat, k: this.k, t: this.t, worn: this.w.s.tiny.hand });
    this.body.showBeads(
      beadsOf(this.w),
      (i) => hasBead(this.w.s, this.w.s.isle, i),
      this.t,
      m,
      this.w.s.isle === 'snow',
    );
  }
  // Is your creature standing between you and the camera? Then it goes see-through.
  blocked(p, q, c) {
    const b = bulk(c),
      dx = q.x - p.x,
      dy = q.y - p.y,
      dz = q.z - p.z;
    for (let i = 0; i <= 10; i++) {
      const u = i / 10,
        y = p.y + dy * u;
      if (
        Math.hypot(p.x + dx * u - c.x, p.z + dz * u - c.z) < b * (y > c.y + b * 1.2 ? 1.5 : 0.95) &&
        y < c.y + b * 3.4
      )
        return true;
    }
    return false;
  }
  // How far back the camera can sit before something solid is in the way.
  room(q, want) {
    const w = this.w,
      L = w.small.solids,
      cp = Math.cos(q.pitch),
      sp = Math.sin(q.pitch),
      dx = Math.sin(q.yaw) * cp,
      dz = Math.cos(q.yaw) * cp;
    for (let d = 1.2; d < want; d += 0.35) {
      const x = q.x + dx * d,
        y = q.y + sp * d,
        z = q.z + dz * d;
      if (y < w.h(x, z) + 0.25) return Math.max(1.5, d - 0.3);
      for (const o of L) {
        if (w.small.ride ? !o.cone : !(o.r > 0.6)) continue;
        const up = (y - o.y) / o.h;
        if (
          up < 1 &&
          y > o.y + (o.under || 0) &&
          Math.hypot(o.x - x, o.z - z) <
            (o.cone ? (o.r + 0.4) * (1 - up * 0.85) : o.e.kind === 'store' ? 3.3 : o.r) + 0.3
        )
          return Math.max(w.small.ride ? 4 : 1.5, d - 0.35);
      }
    }
    return want;
  }
  // Fingertips on the ground.
  pads(dt, m) {
    if (m.ride || m.up || m.move < 0.1) {
      this.pad = 0.1;
      return;
    }
    this.pad = (this.pad ?? 0) - dt * (1 + m.move * 0.48);
    if (this.pad < 0) {
      this.pad = 1;
      const s = this.w.s;
      if (m.wet) this.g.sound('plop', { v: 0.25, rate: 1.3 });
      else if (wears(s, 'flippers')) this.g.sound('plop', { v: 0.3, rate: 0.8 });
      else
        this.g.sound('patter', {
          v: 0.8 + m.move * 0.06,
          rate: wears(s, 'boots') ? 0.75 : wears(s, 'slippers') ? 0.6 : 1,
        });
      if (wears(s, 'bell')) this.g.sound('chime', { v: 0.16 });
    }
  }

  // ---- pictures
  // Right after the world has been drawn, while the picture is still on the canvas.
  develop(canvas) {
    if (!this.want) return;
    this.want = false;
    const w = this.w,
      m = w.small,
      g = this.g;
    if (!m) return;
    const cam = g.view.camera,
      p = new THREE.Vector3(),
      f = new THREE.Vector3();
    cam.getWorldDirection(f);
    const see = (x, y, z, far) => {
        p.set(x, y, z);
        const d = p.distanceTo(cam.position);
        if (d > far) return false;
        if (p.clone().sub(cam.position).dot(f) < 0) return false;
        p.project(cam);
        return Math.abs(p.x) < 0.92 && Math.abs(p.y) < 0.92;
      },
      got = snap(w, see);
    const c = document.createElement('canvas'),
      W = 1280,
      H = Math.round(W * 0.66),
      k = Math.max(W / canvas.width, H / canvas.height);
    c.width = W;
    c.height = H;
    c.getContext('2d').drawImage(
      canvas,
      (W - canvas.width * k) / 2,
      (H - canvas.height * k) / 2,
      canvas.width * k,
      canvas.height * k,
    );
    g.sound('shutter');
    const el = $('#small .photo'),
      name = got.length ? ASKS[got[0]].name : `Day ${Math.floor(w.s.t / 360) + 1}`,
      url = c.toDataURL('image/jpeg', 0.88);
    this.photoT = 8;
    this.photoUp = 0;
    el.hidden = false;
    el.innerHTML = `<img alt="" src="${url}"><figcaption><b>${esc(name)}</b><span>${got.length ? `That’s on your list! ${Object.keys(w.s.tiny.asks).length} of ${ASK_IDS.length}.` : ''}</span><a class="link" download="${esc(name.replace(/[^\w ]/g, ''))}.jpg" href="${url}">Keep it as a file</a></figcaption>`;
    el.classList.remove('in', 'aside');
    void el.offsetWidth;
    el.classList.add('in');
    if (got.length) {
      g.sound('ding', { when: 0 });
      this.fresh();
      const t = document.createElement('canvas');
      t.width = 360;
      t.height = Math.round((360 * H) / W);
      t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
      const small = t.toDataURL('image/jpeg', 0.72);
      for (const k of got) keep(this.book, k, small);
    }
  }
  get book() {
    return bookOf(this.w.s.tiny);
  }
  // One from the album, held up again.
  hold(k) {
    const url = album(this.book)[k];
    if (!url) return;
    const el = $('#small .photo');
    this.bits(false);
    this.photoT = 9;
    this.photoUp = -3;
    el.hidden = false;
    el.classList.remove('in', 'aside');
    el.innerHTML = `<img alt="" src="${url}"><figcaption><b>${esc(ASKS[k].name)}</b><a class="link" download="${esc(ASKS[k].name.replace(/[^\w ]/g, ''))}.jpg" href="${url}">Keep it as a file</a></figcaption>`;
  }
  // Has that earned anything new to wear?
  fresh() {
    const now = earned(this.w.s),
      was = this.had || now;
    this.had = now;
    for (const id of now)
      if (!was.includes(id)) {
        this.g.sound('medal');
        this.ui.toast(`You’ve earned: ${HANDWEAR[id].name}! Press B to try it on.`, 'good');
        this.isNew = id;
      }
  }

  // ---- your bag: things for your hand, beads, and the list of pictures
  bits(on) {
    const el = $('#small .bits'),
      s = this.w.s,
      m = this.w.small;
    if (on && (m.ride || m.game)) return;
    if (on && !this.fitting) this.stood = { yaw: this.cam.yaw, pitch: this.cam.pitch };
    else if (!on && this.fitting && this.stood) {
      Object.assign(this.cam, this.stood);
      this.free = 1;
    }
    if (!on) this.spin = 0;
    this.fitting = on;
    el.hidden = !on;
    document.body.classList.toggle('bagged', !!on);
    this.foot();
    if (!on) return;
    this.shut();
    const at = el.scrollTop,
      have = earned(s),
      T = s.tiny,
      done = Object.keys(T.asks).length,
      book = album(this.book);
    const item = (id) => {
      const H = HANDWEAR[id],
        ok = have.includes(id);
      return `<button data-s="wear" data-v="${id}" aria-pressed="${wears(s, id)}" ${ok ? '' : 'disabled'}><b>${esc(H.name)}${this.isNew === id ? ' <i class="new">New</i>' : ''}</b><span>${ok ? esc(H.text) : esc(H.how(s))}</span></button>`;
    };
    el.innerHTML = `<button class="shutbag" data-s="bits">Close</button><h2>For your hand</h2><p>${have.length ? words('Click something to put it on or take it off.') : 'Nothing yet. Beads, pictures and hide and seek all earn you something.'}</p>${Object.entries(
      SLOTS,
    )
      .map(
        ([k, name]) =>
          `<h3>${name}</h3><div class="wear">${Object.keys(HANDWEAR)
            .filter((id) => HANDWEAR[id].slot === k)
            .sort((a, b) => have.includes(b) - have.includes(a))
            .map(item)
            .join('')}</div>`,
      )
      .join('')}
<h2>Pictures to take, ${done} of ${ASK_IDS.length}</h2><p>${words('Press P to take one.')}</p><ul class="asks">${ASK_IDS.map((k) => `<li class="${T.asks[k] ? 'got' : ''}"><b>${esc(ASKS[k].name)}</b><span>${T.asks[k] ? (book[k] ? `<button class="shot" data-s="hold" data-v="${k}" aria-label="Look at ${esc(ASKS[k].name)} again"><img alt="" src="${book[k]}"></button>` : 'Got it') : esc(ASKS[k].hint)}</span></li>`).join('')}</ul><button class="link" data-s="bits">Close <kbd>B</kbd></button>`;
    el.scrollTop = at;
    if (this.isNew && this.shown !== this.isNew) {
      this.shown = this.isNew;
      const b = el.querySelector('i.new')?.closest('button');
      if (b) el.scrollTop = b.offsetTop - el.clientHeight / 2;
    }
  }

  // The row of keys wraps on a narrow screen, and whatever sits above it has to know how tall it is.
  foot() {
    $('#small').style.setProperty('--foot', `${$('#small footer').offsetHeight + 28}px`);
  }
  draw() {
    const w = this.w,
      m = w.small;
    if (!m) return;
    const c = w.s.creature,
      n = m.near,
      G = m.game,
      own = w.s.isle === 'own',
      by = !m.ride && beside(w, m),
      k = (key, label, a) => `<button data-s="${a}"><kbd>${key}</kbd>${esc(label)}</button>`;
    const keys = m.ride
      ? [k('E', 'Climb down', 'use'), k('Space', 'Jump', 'hop'), k('R', 'Roar', 'roar')]
      : [
          n
            ? k(
                'E',
                n.k === 'dream'
                  ? `Climb into ${c.name}’s dream`
                  : n.k === 'ride'
                    ? `Ride ${c.name}`
                    : n.k === 'wild' || n.k === 'little'
                      ? `Say hello to ${n.name || WILD[n.id].name}`
                      : n.asleep
                        ? 'What’s this?'
                        : n.k === 'pet'
                          ? `Say hello to ${RIVALS[n.id].pet}`
                          : `Talk to ${n.k === 'giant' ? TITANS[n.id].name : n.k === 'rival' ? RIVALS[n.id].name : n.f.name}`,
                'use',
              )
            : '',
          n?.k === 'dream'
            ? k('F', 'Wake it and ride', 'ride')
            : by && n?.k !== 'ride'
              ? k('F', `Ride ${c.name}`, 'ride')
              : '',
          by && !G && c.anim !== 'sleep' ? k('N', 'Hum it to sleep', 'hum') : '',
          k('Space', 'Hop', 'hop'),
          G ? '' : k('C', `Call ${c.name}`, 'call'),
          byFinger() ? '' : '<span><kbd>Shift</kbd>Run</span>',
        ];
    if (!G) keys.push(k('P', 'Picture', 'snap'), m.ride ? '' : k('B', 'Your bag', 'bits'));
    const line = `${keys.join('')}|${beadCount(w.s, w.s.isle)}|${w.s.isle}`;
    if (line !== this.line) {
      this.line = line;
      $('#small .keys').innerHTML = keys.join('');
      this.foot();
      $('#small .where').textContent = w.isle.name;
      $('#small .beads').textContent = own ? '' : `${beadCount(w.s, w.s.isle)} of ${BEADS} beads`;
    }
    const el = $('#small .game');
    if (!G) {
      el.hidden = true;
      $('#small .count').hidden = true;
    } else if (G.t < 0) $('#small .count b').textContent = Math.max(1, Math.ceil(-G.t));
    else {
      el.hidden = false;
      const h = `<b>${G.got} of ${G.pals} found</b><span>${clock(G.done ? G.end : G.t)}</span>${w.s.tiny.hide[w.s.isle] ? `<span class="soft">Best ${clock(w.s.tiny.hide[w.s.isle])}</span>` : ''}`;
      if (h !== this.gl) {
        this.gl = h;
        el.innerHTML = h;
      }
    }
  }
}
const UP = new THREE.Vector3(0, 1, 0),
  clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function g_say(g, f) {
  g.sound('murmur', { x: f.x, z: f.z, v: 2.2, rate: f.child ? 1.35 : 0.85 + (f.look % 7) * 0.05 });
}
function pickLine(s, f, w) {
  const c = s.creature,
    n = c.name,
    a = c.align,
    L = [];
  if (s.god.align < -0.35)
    L.push(
      'You’re… smaller than I’d been told. Please don’t squash me.',
      'I didn’t see anything. I never see anything.',
      'Is this a trick? It feels like a trick.',
    );
  else
    L.push(
      'You’re the hand! You look just like your statue, only with more fingers.',
      'I thought you’d be taller.',
      'Mind the crops, if you don’t mind, Your Handness.',
      'Is it nice, being that big? Do your knees hurt? Do you have knees?',
    );
  L.push(
    ...(a > 0.35
      ? [
          `${n} waved at me this morning. I waved back with both arms.`,
          `I fell asleep against ${n}’s foot once. Best nap of my life.`,
        ]
      : a < -0.35
        ? [`When ${n} walks past, we all pretend to be bushes.`, `My cousin says ${n} only eats people on weekends.`]
        : [
            `I can’t make up my mind about ${n}. I don’t think ${n} can, either.`,
            `${n} stepped over my house yesterday. OVER it.`,
          ]),
  );
  if (w.night) L.push('Shouldn’t hands be in bed by now?');
  if (f.child) L.push('Can you do a cartwheel? I can nearly do a cartwheel.', 'I’ve got a loose tooth. Want to see?');
  return L[Math.floor(Math.random() * L.length)];
}
