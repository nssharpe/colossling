// Inside your creature's dream: the keys, the mouse, where the camera goes and the few words on the screen. The island waits.
import * as THREE from 'three';
import { DreamView } from './view/dreamView.js';
import { ACTIONS, opinion } from './sim/brain.js';
import { DREAMS, WINKS, asleep, makeDream, stepDream, wake, winksAll, winksIn } from './sim/dream.js';
import { drawn } from './pictures.js';
import { clamp, damp, dampAngle, letter, pressing } from './util.js';
import { wears } from './sim/handwear.js';

const $ = (s, r = document) => r.querySelector(s),
  esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const DREAM_HTML = `<div id="dream" hidden><div class="pad"></div><header class="panel"><b class="where"></b><span class="winks" role="img"></span></header><section class="chat panel" hidden></section>
<footer><div class="keys panel"><button data-d="pet" hidden><kbd>E</kbd>Stroke its nose</button><button data-d="hop"><kbd>Space</kbd>Hop, and hold to float</button><span><kbd>Shift</kbd>Run</span></div><button class="big go" data-d="out">Climb out <kbd>X</kbd></button></footer><div class="lids"></div></div>`;

const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const WAKES = {
  kind: [
    'It opens one eye. It knows who you are, even this size.',
    'It was hoping it would be you.',
    'It yawns so wide that you can see all the way down.',
    'It says it was having a lovely dream, and you were in it.',
    'It tries to pick you up. It’s the same size as you, so you both fall over.',
  ],
  wicked: [
    'It opens one eye, and growls. Then it sees who it is, and stops.',
    'It was guarding something. It can’t remember what.',
    'It says it wasn’t asleep. It was waiting to pounce on you.',
    'It yawns, and a bit of smoke comes out.',
    'It looks around for something to knock over. There’s only you. It decides not to.',
  ],
};
const touch = () => matchMedia('(pointer: coarse)').matches;
export class DreamRoom {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
    this.on = false;
    this.view = null;
    this.keys = new Set();
    this.ptr = null;
    this.cam = { yaw: 0, pitch: 0.36, dist: 8.5, x: 0, y: 0, z: 0 };
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
  }
  hook() {
    const el = $('#dream'),
      pad = $('#dream .pad');
    el.onclick = (e) => {
      if (e.target.closest('.chat')) {
        this.chatT = 0;
        return;
      }
      const b = e.target.closest('[data-d]');
      if (b && b.dataset.d !== 'hop') this.act(b.dataset.d);
    };
    el.oncontextmenu = (e) => e.preventDefault();
    const hop = $('#dream [data-d=hop]');
    hop.onpointerdown = (e) => {
      e.preventDefault();
      hop.setPointerCapture?.(e.pointerId);
      this.held = true;
      this.hop();
    };
    hop.onpointerup = hop.onpointercancel = () => {
      this.held = false;
    }; // held down, it's the float button on a touchscreen
    pad.onpointerdown = (e) => {
      if (!this.on || this.ptr) return;
      this.g.wake();
      pad.setPointerCapture?.(e.pointerId);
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
    };
    pad.onpointermove = (e) => {
      const p = this.ptr;
      if (!p || e.pointerId !== p.id) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (!p.go && Math.hypot(p.x - p.x0, p.y - p.y0) > 7) p.look = true;
      if (p.look) {
        this.cam.yaw -= dx * 0.0062;
        this.cam.pitch = clamp(this.cam.pitch + dy * 0.0045, -0.25, 1.3);
        this.free = 2;
      }
    };
    pad.onpointerup = pad.onpointercancel = (e) => {
      const p = this.ptr;
      if (!p || e.pointerId !== p.id) return;
      if (!p.look && !p.go && p.t < 0.25) this.hop();
      this.ptr = null;
    };
    pad.addEventListener(
      'wheel',
      (e) => {
        this.cam.dist = clamp(this.cam.dist * Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), 4, 16);
      },
      { passive: true },
    );
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('resize', () => {
      if (this.on) this.foot();
    });
    addEventListener('blur', () => {
      this.keys.clear();
      this.ptr = null;
      this.held = false;
    });
  }
  get ready() {
    const w = this.g.world;
    return !!w?.small && !w.small.ride && !w.small.game && asleep(w);
  }
  build() {
    if (!this.view) this.view = new DreamView();
    this.view.resize(innerWidth, innerHeight);
  }
  // Made ready while you're walking up to it, so climbing in doesn't stop the game.
  prepare() {
    if (this.made || this.on || !this.ready) return;
    const w = this.g.world;
    this.build();
    this.made = this.make(w);
    this.view.show(this.made, w.s.creature, this.minds(w));
    this.look(0.016, true);
    this.view.update(0.016, { align: w.s.god.align, worn: w.s.tiny.hand });
    this.g.renderer.compileAsync(this.view.scene, this.view.camera).catch(() => {});
  }
  make(w) {
    return Object.assign(makeDream(w.s), { of: w, at: w.s.t });
  }
  // What it feels most strongly about, for good or ill.
  minds(w) {
    const m = w.s.creature.mind;
    return Object.keys(ACTIONS)
      .filter((id) => !ACTIONS[id].quiet && drawn(id))
      .map((id) => [id, opinion(m, id)])
      .filter(([, o]) => Math.abs(o) > 0.2)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      .slice(0, 12)
      .map(([id, o], i, all) => all[(i + (w.s.tiny.slept || 0) * 3) % all.length])
      .slice(0, 3)
      .map(([id, o]) => [id, o < 0]);
  } // three different ones each night

  enter() {
    const g = this.g,
      w = g.world;
    if (this.on || !this.ready || g.paused || g.sailing || (w.s.won && !w.s.won.seen)) return;
    const fresh = !this.made || this.made.of !== w || w.s.t - this.made.at > 60 || this.made.id !== makeDream(w.s).id; // not last night's
    this.build();
    if (fresh) {
      this.made = this.make(w);
      this.view.show(this.made, w.s.creature, this.minds(w));
    }
    this.D = this.made;
    this.made = null;
    this.had = w.s.tiny.winks[this.D.id] || 0;
    this.on = g.paused = true;
    this.keys.clear();
    this.ptr = null;
    this.held = false;
    this.out = 0;
    this.free = 0;
    this.pad = 0;
    this.asked = 0;
    this.told = null;
    const m = this.D.me;
    Object.assign(this.cam, { yaw: m.ry + Math.PI, pitch: 0.36, x: m.x, y: m.y + 1, z: m.z });
    document.body.classList.add('dreaming');
    const el = $('#dream');
    el.hidden = false;
    el.classList.remove('in', 'over');
    void el.offsetWidth;
    el.classList.add('in');
    $('#dream .where').textContent = DREAMS[this.D.id].name;
    g.sound('whoosh', { rate: 0.7 });
    this.draw();
    document.activeElement?.blur?.();
    const first = !w.s.tiny.slept && !winksAll(w.s),
      N = w.s.creature.name;
    this.say(
      DREAMS[this.D.id].name,
      `${DREAMS[this.D.id].text} ${first ? `Somewhere at the far end, ${N} is fast asleep, as small as the day it hatched. Hop across and find it. You can float in here: ${touch() ? 'keep your finger on Hop' : 'hold Space'}.` : `${N} is at the far end.`}`,
      first ? 13 : 7,
    );
  }
  say(who, text, sec) {
    const el = $('#dream .chat');
    el.innerHTML = `<h2>${esc(who)}</h2><p>${esc(text)}</p>`;
    el.hidden = false;
    this.chatT = sec;
  }
  leave() {
    if (!this.on) return;
    const g = this.g,
      w = g.world,
      D = this.D,
      N = w.s.creature.name;
    this.on = false;
    document.body.classList.remove('dreaming');
    $('#dream').hidden = true;
    g.paused = false;
    g.sound('whoosh');
    g.save();
    if (!D.done && D.t > 6) w.s.tiny.dreamt = D.id; // next time it's a different one
    const n = D.got - this.old;
    this.ui.toast(
      D.done
        ? `${N} woke up rested, and looked around for somebody small.`
        : `You climbed out. ${N} is still asleep, and dreaming about something else by now.`,
      D.done ? 'good' : 'plain',
    );
    if (D.done)
      this.ui.toast(
        `${DREAMS[D.id].name}: you reached it in ${clock(D.time)}.${D.best ? ' That’s your fastest yet.' : D.best === false ? ` Your fastest is ${clock(w.s.tiny.woke[D.id])}.` : ''}`,
        'plain',
      );
    if (n > 0) this.ui.toast(`${n === 1 ? 'One new wink' : `${n} new winks`}. That’s ${winksAll(w.s)} of 40.`, 'good');
    this.ui.small.fresh();
    if (n > 0 && winksAll(w.s) === 40) setTimeout(() => this.ui.panels.forty(w), 1800);
    if (D.done) this.ui.helpers.say('dreamBack'); // winks are yours however you left
  }
  reset() {
    this.on = false;
    this.made = null;
    this.D = null;
    document.body.classList.remove('dreaming');
    const el = $('#dream');
    if (el) el.hidden = true;
  }
  get old() {
    let n = 0;
    for (const w of this.D.winks) if (w.got && (this.had >> w.i) & 1) n++;
    return n;
  } // winks picked up again tonight

  key(e) {
    if (!this.on) return false;
    if (e.ctrlKey || e.metaKey || e.altKey) return true;
    if (pressing(e)) return true;
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    this.keys.add(e.code);
    this.g.wake();
    if (e.repeat) return true;
    if (e.code === 'Escape' || letter(e) === 'x') this.act('out');
    else if (e.code === 'Space') this.hop();
    else if (letter(e) === 'e' || e.code === 'Enter') this.act('pet');
    return true;
  }
  hop() {
    if (this.on && !this.D.done) this.D.me.hop = true;
  }
  act(k) {
    if (!this.on) return;
    if (k === 'out') {
      if (this.D.done) return;
      if (this.D.t < 6 || performance.now() - (this.asked || -1e4) < 5000) {
        this.asked = 0;
        return this.leave();
      }
      this.asked = performance.now();
      return this.say(
        'Leaving already?',
        `${touch() ? 'Press “Climb out”' : 'Press X'} again to climb out. Any winks you’ve found are yours to keep.`,
        5,
      );
    }
    if (k !== 'pet' || !this.D.near || this.D.done) return;
    const g = this.g,
      w = g.world,
      D = this.D;
    if (!wake(D, w)) return;
    const P = D.pet;
    D.me.ry = Math.atan2(P.x - D.me.x, P.z - D.me.z);
    this.view.walker.hello();
    this.view.burst(P.x, P.y + 1.2, P.z, 40, ['#ff9fc0', '#ffe59a', '#ffffff'], 5);
    g.sound('purr');
    g.sound('hello');
    this.out = 3.4;
    const L = WAKES[w.s.creature.align < -0.35 ? 'wicked' : 'kind'];
    this.say(w.s.creature.name, L[(w.s.tiny.slept - 1) % L.length], 9);
    this.draw();
  }

  news(k, o) {
    const g = this.g,
      V = this.view,
      m = this.D.me,
      s = (n, v) => g.sound(n, v);
    if (k === 'hop') s('hop');
    else if (k === 'land') s('patter', { v: 1 });
    else if (k === 'boing') s('boing', { v: 0.8 });
    else if (k === 'crumb') s('heap', { v: 0.5 });
    else if (k === 'bump') s('thud', { v: 0.4 });
    else if (k === 'worry') {
      s('giggle', { v: 0.8, rate: 0.8 });
      V.burst(o.x, o.y + 0.6, o.z, 16, ['#4a3a66', '#8a78b0', '#ffffff']);
    } else if (k === 'palm') s('heap', { v: 0.45, rate: 0.7 });
    else if (k === 'bubble') {
      s('plink', { v: 0.6, rate: 0.6 });
      if (!this.rode) {
        this.rode = true;
        this.say(
          'In a bubble',
          `It knows where it’s going. ${touch() ? 'Press Hop' : 'Press Space'} if you want to get out early.`,
          4.5,
        );
      }
    } else if (k === 'pop') {
      s('plink', { v: 0.7, rate: 1.5 });
      V.burst(m.x, m.y + 0.7, m.z, 18, ['#ffffff', '#bfe8ff', '#ffd0e4'], 3);
    } else if (k === 'fall') {
      s('whoosh');
      const el = $('#dream');
      el.classList.remove('fell');
      void el.offsetWidth;
      el.classList.add('fell');
      Object.assign(this.cam, { x: m.x, y: m.y, z: m.z });
      if (this.D.falls === 3 && !this.keys.has('Space'))
        this.say(
          'Falling',
          `It’s only a dream, so you land back on something solid. ${touch() ? 'Keep your finger on Hop' : 'Hold Space'} on the way down and you’ll float further.`,
          7,
        );
    } else if (k === 'wink') {
      s('ding', { rate: o.fresh ? 1 : 0.8 });
      V.burst(m.x, m.y + 1, m.z);
      this.draw();
      if (this.D.got === WINKS) {
        s('medal');
        this.say('Eight winks', 'That’s every one in this dream.', 5);
      }
    }
  }
  spot(p) {
    const V = this.view.camera,
      r = (this.ray ||= new THREE.Raycaster());
    r.setFromCamera((this.ndc ||= new THREE.Vector2()).set((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2), V);
    const d = r.ray.direction,
      o = r.ray.origin,
      t = (this.D.me.y - o.y) / (d.y || -1e-6);
    return t > 0 && t < 90 ? { x: o.x + d.x * t, z: o.z + d.z * t } : { x: o.x + d.x * 40, z: o.z + d.z * 40 };
  }
  // Which way to go, seen from the camera, the same as on the island.
  steer(dt) {
    const K = this.keys,
      q = this.cam,
      m = this.D.me,
      P = this.ptr,
      has = (...a) => a.some((c) => K.has(c));
    const f = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'),
      s = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft');
    let x = -(Math.sin(q.yaw) * f - Math.cos(q.yaw) * s),
      z = -(Math.cos(q.yaw) * f + Math.sin(q.yaw) * s),
      run = has('ShiftLeft', 'ShiftRight');
    if (P && !P.look) {
      P.t += dt;
      if (P.t > 0.22) P.go = true;
      if (P.go) {
        const a = this.spot(P),
          dx = a.x - m.x,
          dz = a.z - m.z,
          d = Math.hypot(dx, dz);
        if (d > 0.5) {
          x = dx / d;
          z = dz / d;
          run = d > 5;
        }
      }
    }
    const n = Math.hypot(x, z);
    m.go = { x: n > 1 ? x / n : x, z: n > 1 ? z / n : z, run, hold: K.has('Space') || !!this.held };
    return n;
  }
  // How far back the camera can go before something in the dream gets between it and you.
  room(q, c, far) {
    const D = this.D || this.made,
      x = Math.sin(q.yaw) * c,
      y = Math.sin(q.pitch),
      z = Math.cos(q.yaw) * c;
    for (let d = 1; d < far; d += 0.5)
      for (const p of D.pieces) {
        if (p.gone > 0) continue;
        const h = q.y + y * d + 0.4,
          top = p.y + p.dy;
        if (
          h < top + 0.35 &&
          h > top - 1.2 - p.r * 0.45 &&
          Math.hypot(q.x + x * d - p.x - p.dx, q.z + z * d - p.z - p.dz) < p.r + 0.3
        )
          return Math.max(2.4, d - 0.5);
      }
    return far;
  }
  look(dt, now) {
    const q = this.cam,
      D = this.D || this.made,
      m = D.me,
      v = this.view.camera,
      go = Math.hypot(m.go.x, m.go.z);
    this.free = Math.max(0, (this.free || 0) - dt);
    if (go > 0.01 && !this.free && !this.ptr?.go) {
      const back = m.ry + Math.PI,
        off = Math.atan2(Math.sin(back - q.yaw), Math.cos(back - q.yaw));
      if (Math.abs(off) < 2.4) q.yaw += off * Math.min(1, dt * 1.1);
    }
    if (D.near && !D.done && go < 0.01 && !this.free && !this.ptr) {
      q.yaw = dampAngle(q.yaw, Math.atan2(m.x - D.pet.x, m.z - D.pet.z) + 0.95, 1.6, dt);
    } // round to the side, so you're not in front of it
    if (D.done) {
      q.yaw = dampAngle(q.yaw, Math.atan2(m.x - D.pet.x, m.z - D.pet.z) + 0.9, 2, dt);
      q.pitch = damp(q.pitch, 0.2, 2, dt);
    }
    const k = D.done ? 0.62 : 1,
      tx = D.done ? (m.x + D.pet.x) / 2 : m.x,
      tz = D.done ? (m.z + D.pet.z) / 2 : m.z;
    q.x = now ? tx : damp(q.x, tx, 12, dt);
    q.z = now ? tz : damp(q.z, tz, 12, dt);
    q.y = now ? m.y + 1 : damp(q.y, m.y + 1, m.up ? 4 : 8, dt);
    const c = Math.cos(q.pitch),
      far = q.dist * k,
      clear = this.room(q, c, far);
    this.in = now ? clear : damp(this.in ?? clear, clear, clear < (this.in ?? clear) ? 14 : 2.5, dt);
    const d = Math.min(far, this.in);
    v.position.set(q.x + Math.sin(q.yaw) * c * d, q.y + Math.sin(q.pitch) * d + 0.4, q.z + Math.cos(q.yaw) * c * d);
    v.lookAt(q.x, q.y + 0.5, q.z);
    v.updateMatrixWorld();
  }
  tick(dt) {
    const g = this.g,
      D = this.D,
      w = g.world,
      V = this.view,
      m = D.me;
    V.resize(innerWidth, innerHeight);
    this.steer(dt);
    let left = Math.min(dt, 0.1);
    while (left > 1e-5) {
      const h = Math.min(left, 1 / 60);
      stepDream(D, w.s, h, (k, o) => this.news(k, o));
      left -= h;
    }
    if (!m.up && m.move > 0.1) {
      this.pad -= dt * (1 + m.move * 0.48);
      if (this.pad < 0) {
        this.pad = 1;
        g.sound('patter', { v: 0.8, rate: wears(w.s, 'slippers') ? 0.6 : 1.1 });
      }
    }
    for (const [i, s] of V.minds.entries()) {
      const k = (this.told ||= new Set()),
        o = V.mindful?.[i];
      if (o && !k.has(i) && $('#dream .chat').hidden && Math.hypot(s.position.x - m.x, s.position.z - m.z) < 10.5) {
        k.add(i);
        g.sound('ding', { v: 0.4, rate: 0.7 });
        const a = ACTIONS[o[0]].say;
        this.say('On its mind', `${a[0].toUpperCase()}${a.slice(1)}. It thinks that’s ${o[1] ? 'bad' : 'good'}.`, 4.5);
      }
    }
    this.look(dt);
    if (D.near !== this.close) {
      this.close = D.near;
      this.draw();
    }
    if ((this.chatT -= dt) < 0) $('#dream .chat').hidden = true;
    if (D.done && (this.out -= dt) < 0.9) $('#dream').classList.add('over');
    V.update(dt, {
      align: w.s.god.align,
      worn: w.s.tiny.hand,
      had: this.had,
      plain: !g.renderer.shadowMap.autoUpdate,
      calm: this.calm.matches,
    });
    g.renderer.render(V.scene, V.camera);
    if (D.done && this.out < 0) this.leave();
  }
  // The message sits on top of the buttons, however many rows they take.
  foot() {
    $('#dream').style.setProperty('--foot', `${$('#dream footer').offsetHeight + 24}px`);
  }
  draw() {
    const D = this.D;
    if (!D) return;
    $('#dream [data-d=pet]').hidden = !D.near || D.done;
    $('#dream [data-d=out]').hidden = D.done;
    const el = $('#dream .winks');
    el.innerHTML = D.winks.map((w) => `<i class="${w.got ? 'got' : (this.had >> w.i) & 1 ? 'old' : ''}"></i>`).join('');
    el.setAttribute('aria-label', `${winksIn(this.g.world.s, D.id)} of ${WINKS} winks found in this dream`);
    this.foot();
  }
}
