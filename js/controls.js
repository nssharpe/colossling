// Turns the mouse, trackpad, keyboard or fingers into the hand and the camera.
import * as THREE from 'three';
const up3 = new THREE.Vector3();
import { clamp, damp, dampAngle, dist2, letter, pressing } from './util.js';
import { readShape } from './shapes.js';
import { MIRACLES } from './sim/world.js';
import { feedback, callCreature } from './sim/creature.js';
import { trialTap, trialDraw } from './sim/trials.js';
import { usingWhelk } from './sim/whelks.js';
import { byFinger, used } from './screen.js';

export class Controls {
  constructor(canvas, game) {
    this.el = canvas;
    this.g = game;
    this.cam = { focus: new THREE.Vector3(2, 9, 4), dist: 34, yaw: 0.5, pitch: 0.62 };
    this.want = { x: 2, z: 4, dist: 34, yaw: 0.5, pitch: 0.62 };
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2, px: 0, py: 0, speed: 0, inside: false };
    this.mode = null;
    this.keys = new Set();
    this.casting = false;
    this.trail = [];
    this.fingers = new Map();
    this.hit = null;
    this.ground = null;
    this.ray = new THREE.Raycaster();
    this.v2 = new THREE.Vector2();
    this.handPos = new THREE.Vector3(0, 12, 10);
    this.strokeT = 0;
    this.swing = 0;
    const on = (t, e, f, o) => t.addEventListener(e, f, o);
    on(window, 'pointerdown', (e) => used(e.pointerType), true);
    on(canvas, 'pointerdown', (e) => this.down(e));
    on(window, 'pointermove', (e) => this.move(e));
    on(window, 'pointerup', (e) => this.up(e));
    on(window, 'pointercancel', (e) => this.up(e));
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    on(canvas, 'dblclick', () => this.dbl());
    on(
      canvas,
      'wheel',
      (e) => {
        e.preventDefault();
        if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX))
          this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.012 : 0.0016)));
        else {
          this.want.yaw += e.deltaX * 0.003;
          this.bump('turn', Math.abs(e.deltaX) * 0.003);
        }
      },
      { passive: false },
    );
    on(window, 'keydown', (e) => this.key(e));
    on(window, 'keyup', (e) => this.keys.delete(e.code));
    on(window, 'blur', () => {
      this.keys.clear();
      this.fingers.clear();
      this.cancel();
    });
  }
  get world() {
    return this.g.world;
  }
  get active() {
    return this.g.playing && !this.g.paused && !this.g.ui.small?.on;
  }

  zoom(k) {
    this.want.dist = clamp(this.want.dist * k, 9, 150);
    this.bump('zoom', 0.2);
  }
  // Counts what the player has tried, for the first lesson.
  bump(what, n) {
    if (this.world) {
      const t = (this.world.s.wishes.tried ||= {});
      t[what] = (t[what] || 0) + n;
    }
  }
  aim(cx, cy) {
    this.v2.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    this.ray.setFromCamera(this.v2, this.g.view.camera);
    return this.ray.ray;
  }
  onPlane(cx, cy, y) {
    const r = this.aim(cx, cy),
      t = (y - r.origin.y) / r.direction.y;
    return t > 0 && t < 500 ? r.at(t, new THREE.Vector3()) : null;
  }

  setCasting(on) {
    if (this.mode === 'draw') this.mode = null;
    this.casting = on && !!this.world?.s;
    if (on && this.world) {
      this.world.hand.charge = null;
      this.dropHeld();
    }
    this.trail = [];
    this.g.ui.setCasting(this.casting);
  }
  dropHeld() {
    const w = this.world;
    if (w.hand.hold) {
      w.hand.vx = w.hand.vz = 0;
      w.release(false);
    }
  }

  down(e) {
    if (!this.active) return;
    this.shy = 0;
    this.g.wake();
    this.el.setPointerCapture?.(e.pointerId);
    if (e.pointerType === 'touch') {
      this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.fingers.size > 1) return this.another();
      this.lead = e.pointerId;
      this.path = [[e.timeStamp, e.clientX, e.clientY]];
      this.land(e);
    }
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    this.mouse.inside = true;
    if (e.button === 2 || e.button === 1) {
      this.mode = this.mode || 'orbit';
      return;
    }
    if (this.stuck && e.button === 0) this.letGo = true; // "click once to pick up": this is the second click
    if (e.button !== 0 || this.mode) return;
    this.look();
    const w = this.world,
      hit = this.hit;
    if (w.s.tussle && !(w.s.tussle.st === 'after' && hit?.type === 'creature')) {
      this.mode = 'orbit';
      return;
    } // during a tussle you can only look, and call the moves
    this.press = { t: 0, x: e.clientX, y: e.clientY, far: 0, home: hit?.type === 'spire' };
    if (this.casting) {
      this.mode = 'draw';
      this.trail = [[e.clientX, e.clientY]];
      return;
    }
    if (this.g.ui.shaper.down()) {
      this.mode = this.g.ui.shaper.stroke ? 'shape' : 'none';
      return;
    }
    if (w.hand.charge && hit?.type === 'egg') w.hand.charge = null; // the egg wants rubbing, not a miracle
    if (w.hand.charge) {
      this.mode = 'cast';
      return;
    }
    // During a challenge its own pieces come first.
    if (w.s.trial && this.ground) {
      const g = this.ground;
      if (trialTap(w, g.x, g.z)) {
        this.mode = 'none';
        return;
      }
      if (w.grabHeap(g.x, g.z)) {
        this.mode = 'hold';
        w.hand.vx = w.hand.vy = w.hand.vz = 0;
        return;
      }
    }
    if (hit?.type === 'shell') {
      w.grab(hit);
      this.mode = 'none';
      return;
    }
    if (hit?.type === 'trial') {
      this.g.ui.panels.askTrial(hit.e.id);
      this.mode = 'none';
      return;
    }
    if (hit?.type === 'door' || hit?.type === 'want') {
      this.g.ui.helpers.door(hit.type === 'want' ? hit.e : null);
      if (hit.type === 'door') {
        this.mode = 'none';
        return;
      }
    }
    if (hit?.type === 'creature') {
      this.mode = 'stroke';
      this.strokeT = 0;
      return;
    }
    if (hit?.type === 'egg') {
      this.mode = 'egg';
      return;
    }
    if (this.g.ui.little.down(hit, this)) return;
    if (hit?.type === 'rival' || hit?.type === 'pet') {
      this.g.ui.bouts.about();
      this.mode = 'none';
      return;
    }
    if (hit?.type === 'glyph') {
      w.findGlyph(hit.e);
      this.mode = 'none';
      return;
    }
    if (hit && ['thing', 'folk', 'store'].includes(hit.type)) {
      if (w.grab(hit)) {
        this.mode = 'hold';
        w.hand.vx = w.hand.vy = w.hand.vz = 0;
        return;
      }
      this.mode = 'none';
      return;
    }
    const r = this.aim(e.clientX, e.clientY);
    this.panY = this.ground ? this.ground.y : 0;
    this.panAt = this.onPlane(e.clientX, e.clientY, this.panY);
    this.mode = this.panAt ? 'pan' : 'orbit';
    void r;
  }
  // A finger comes down somewhere new without having travelled there, so getting there mustn't look like a throw.
  land(e) {
    const m = this.mouse,
      h = this.world.hand;
    m.px = e.clientX;
    m.py = e.clientY;
    m.speed = 0;
    h.vx = h.vy = h.vz = 0;
    this.landed = { x: e.clientX, y: e.clientY };
  }
  // How fast the finger was really going over its last tenth of a second, by its own clock. A slow phone can miss a whole
  // flick between two pictures, and then the hand hasn't moved yet, so here it gets the speed the finger had.
  swift(e) {
    if (e.pointerType !== 'touch' || !this.path || !(e.timeStamp > 0)) return false;
    let from = this.path[0];
    for (const s of this.path) if (e.timeStamp - s[0] >= 100) from = s;
    const secs = (e.timeStamp - from[0]) / 1000,
      h = this.world.hand;
    if (!(secs > 0) || Math.hypot(e.clientX - from[1], e.clientY - from[2]) / secs < 350) return false;
    const a = this.onPlane(from[1], from[2], h.y),
      b = this.onPlane(e.clientX, e.clientY, h.y);
    const vx = a && b ? (b.x - a.x) / secs : 0,
      vz = a && b ? (b.z - a.z) / secs : 0;
    if (Math.hypot(vx, vz) > Math.hypot(h.vx, h.vz)) Object.assign(h, { vx, vz });
    return true;
  }
  // One more finger. Two at once zoom and turn. In the middle of something, the first finger carries on with it, and
  // if it's holding a thing it keeps hold.
  another() {
    if (this.fingers.size > 2 || this.mode === 'pinch') return;
    const p = this.press,
      busy = ['hold', 'draw', 'cast', 'egg', 'stroke', 'shape'].includes(this.mode) && p && (p.t > 0.25 || p.far > 12);
    if (busy && this.mode !== 'hold') return;
    if (!busy) {
      this.cancel();
      this.mode = 'pinch';
    }
    this.pinch = this.span();
  }
  // Two fingers moved: zoom, turn and tip the view.
  squeeze() {
    const s = this.span(),
      p = this.pinch;
    this.zoom(p.d / Math.max(20, s.d));
    const turn = Math.atan2(Math.sin(s.a - p.a), Math.cos(s.a - p.a)); // never the long way around
    this.want.yaw -= turn;
    this.bump('turn', Math.abs(turn));
    this.want.pitch = clamp(this.want.pitch + (s.y - p.y) * 0.004, 0.16, 1.35);
    this.pinch = s;
  }
  move(e) {
    if (e.pointerType === 'touch' && this.fingers.has(e.pointerId)) {
      this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.active && this.pinch && this.fingers.size === 2) this.squeeze();
      if (e.pointerId !== this.lead || this.mode === 'pinch') return; // the hand goes with the first finger
      this.path.push([e.timeStamp, e.clientX, e.clientY]);
      if (this.path.length > 40) this.path.shift();
    }
    const m = this.mouse,
      dx = e.clientX - m.x,
      dy = e.clientY - m.y;
    m.x = e.clientX;
    m.y = e.clientY;
    m.inside = true;
    m.onLand = e.target === this.el || !!this.mode;
    if (this.press) this.press.far += Math.hypot(dx, dy);
    if (!this.active) return;
    if (this.mode === 'orbit') {
      this.want.yaw -= dx * 0.006;
      this.want.pitch = clamp(this.want.pitch + dy * 0.005, 0.16, 1.35);
      this.bump('turn', Math.abs(dx) * 0.004);
    } else if (this.mode === 'pan') {
      const p = this.onPlane(e.clientX, e.clientY, this.panY);
      if (p) {
        const c = this.cam,
          gx = clamp(this.panAt.x - p.x, -14, 14),
          gz = clamp(this.panAt.z - p.z, -14, 14);
        this.want.x = clamp(this.want.x + gx, -115, 115);
        this.want.z = clamp(this.want.z + gz, -115, 115);
        c.focus.x = this.want.x;
        c.focus.z = this.want.z;
        this.placeCamera();
        this.panAt = this.onPlane(e.clientX, e.clientY, this.panY) || this.panAt;
        this.bump('move', Math.hypot(gx, gz) * 0.14);
      }
    } else if (this.mode === 'draw') {
      const l = this.trail[this.trail.length - 1];
      if (Math.hypot(l[0] - e.clientX, l[1] - e.clientY) > 3) this.trail.push([e.clientX, e.clientY]);
      this.g.ui.drawTrail(this.trail);
    }
  }
  span() {
    const [a, b] = [...this.fingers.values()];
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]), y: (a[1] + b[1]) / 2 };
  }
  up(e) {
    if (this.fingers.delete(e.pointerId)) {
      if (this.fingers.size < 2) this.pinch = null;
      if (this.mode !== 'pinch' && e.pointerId !== this.lead) return; // the other finger still has hold of things
    }
    const mode = this.mode,
      w = this.world;
    if (!mode) return;
    if (mode === 'hold' && (this.sticky || this.stuck) && !this.letGo && e.type !== 'pointercancel' && w?.hand.hold) {
      this.stuck = true; // it stays in the hand until the next click
      return;
    }
    this.stuck = this.letGo = false;
    if (mode === 'pinch') {
      if (this.fingers.size < 2) this.mode = null;
      return;
    }
    // The phone took the finger away, for a swipe of its own. Put things down gently and do nothing else.
    if (e.type === 'pointercancel') {
      this.cancel();
      this.press = null;
      return;
    }
    if ((mode === 'orbit') !== (e.button === 2 || e.button === 1) && mode === 'orbit' && e.button !== 0) return;
    this.mode = null;
    if (mode === 'shape') this.g.ui.shaper.up();
    else if (mode === 'none') this.g.ui.shaper.release();
    if (!w || !this.active) return;
    if (mode === 'pan' && this.press?.yard && this.press.far < 7 && this.press.t < 0.45) {
      const e = this.press.yard;
      this.press = null;
      return this.g.ui.little.kin.read(e);
    }
    if (mode === 'pan' && this.press?.home && this.press.far < 7 && this.press.t < 0.45) {
      this.press = null;
      return this.g.ui.home.enter();
    }
    // A tap never throws, and neither does letting go slowly.
    const swift = this.swift(e),
      flick = (this.press?.far || 0) > 24 && (swift || this.mouse.speed >= 350);
    if (mode === 'hold') {
      // Only a real flick of the wrist throws, however far out you are. The view sliding along under
      // the hand doesn't count, and neither does letting go over a panel.
      const panel = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.panel');
      w.hand.flick = 16 * clamp(this.cam.dist / 28, 1, 3.2);
      if (!flick || panel) w.hand.vx = w.hand.vz = 0;
      w.release(!panel);
    } else if (mode === 'cast') {
      let p = this.spot();
      if (!flick) w.hand.vx = w.hand.vz = 0;
      const b = w.s.wishes.open.beacon;
      // Clicking the beacon's bowl means the beacon, not the hillside behind it.
      if (
        b &&
        w.hand.charge === 'fireball' &&
        this.aim(this.mouse.x, this.mouse.y).distanceToPoint(new THREE.Vector3(b.x, w.h(b.x, b.z) + 3.4, b.z)) < 3.4
      ) {
        p = b;
        w.hand.vx = w.hand.vz = 0;
      }
      if (p) w.castCharged(p.x, p.z);
    } else if (mode === 'draw') {
      const known = Object.keys(MIRACLES).filter((k) => w.s.god.skills[k]),
        s = readShape(this.trail, new Set(known.map((k) => MIRACLES[k].shape)));
      this.trail = [];
      this.g.ui.drawTrail([]);
      if (!s) {
        this.g.ui.toast(
          'That shape didn’t come through. Hold the button and draw it again, a little bigger.',
          'plain',
          'reply',
        );
        this.g.sound('no');
        return;
      }
      const m = Object.keys(MIRACLES).find((k) => MIRACLES[k].shape === s.name);
      if (trialDraw(w, m)) return;
      if (w.charge(m)) {
        this.setCasting(false);
        w.hand.charge = m;
        this.g.ui.toast(
          `${MIRACLES[m].name} is in your hand. ${m === 'fireball' ? 'Click to drop it, or drag and let go to throw it.' : 'Click where you want it.'}`,
          'good',
          'reply',
        );
      }
    } else if (mode === 'little') this.g.ui.little.up(this, e);
    else if (mode === 'stroke') {
      // One short, straight flick is a swat. Anything longer was petting, however lively.
      const p = this.press,
        net = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (p.t < 0.35 && net > 80 && p.far < net * 1.4) this.judge(-1);
      else if (p.far < 6 && p.t < 0.26) this.g.sound('hello');
    }
    this.press = null;
  }
  cancel() {
    this.g.ui?.shaper.up();
    if (this.world && this.mode === 'hold') this.dropHeld();
    this.stuck = this.letGo = false;
    this.mode = null;
    this.pinch = null;
    this.trail = [];
    this.g.ui?.drawTrail([]);
  }
  dbl() {
    if (this.active && !this.g.ui.shaper.working && this.hit?.type !== 'creature' && this.ground && !this.casting) {
      this.follow = false;
      this.want.x = this.ground.x;
      this.want.z = this.ground.z;
      this.want.dist = Math.min(this.want.dist, 32);
    }
  }
  // A close look at the creature, then back to a comfortable height unless the player has taken over.
  closeUp(c, dist, secs, pitch = 0.3) {
    this.flyTo(c.x, c.z, dist);
    this.follow = false;
    this.want.pitch = pitch;
    const low = this.want.pitch;
    if (secs) setTimeout(() => this.easeBack(low), secs * 1000);
  }
  easeBack(low = this.want.pitch) {
    if (this.want.pitch === low && low < 0.55) {
      this.want.pitch = 0.58;
      this.want.dist = Math.max(this.want.dist, 25);
    }
  }
  // Stand where every one of these points can be seen between the panel at the top and the miracles below.
  frame(points, yaw, pitch, min = 26, clear = 195, foot = 160) {
    const W = innerWidth,
      H = innerHeight,
      fit = Math.min(1, H / 720), // a phone on its side has less at the top and the bottom, and less room too
      tan = Math.tan((46 * Math.PI) / 360),
      wide = tan * (W / H),
      top = 1 - (2 * clear * fit) / H,
      low = -1 + (2 * foot * fit) / H,
      side = 0.8;
    const sy = Math.sin(yaw),
      cy = Math.cos(yaw),
      sp = Math.sin(pitch),
      cp = Math.cos(pitch),
      w = this.world,
      ys = points.map((p) => p.y ?? w.h(p.x, p.z));
    let x = 0,
      z = 0,
      dist = min;
    for (const p of points) {
      x += p.x / points.length;
      z += p.z / points.length;
    }
    for (; dist < 92; dist += 3) {
      let fits = false;
      for (let n = 0; n < 16 && !fits; n++) {
        const y0 = Math.max(0, w.h(x, z));
        let l = 9,
          r = -9,
          b = 9,
          t = -9;
        points.forEach((p, i) => {
          const dx = p.x - x - sy * cp * dist,
            dy = ys[i] - y0 - sp * dist,
            dz = p.z - z - cy * cp * dist,
            far = Math.max(1, -(dx * sy * cp + dy * sp + dz * cy * cp)),
            a = (dx * cy - dz * sy) / (far * wide),
            u = (-dx * sy * sp + dy * cp - dz * cy * sp) / (far * tan);
          l = Math.min(l, a);
          r = Math.max(r, a);
          b = Math.min(b, u);
          t = Math.max(t, u);
        });
        fits = l > -side && r < side && b > low && t < top;
        // Small steps, or steep ground throws it off.
        const mx = ((l + r) / 2) * dist * wide * 0.7,
          my = (((b + t) / 2 - (top + low) / 2) * dist * tan * 0.55) / Math.max(0.3, sp);
        x += cy * mx - sy * my;
        z += -sy * mx - cy * my;
      }
      if (fits) break;
    }
    this.flyTo(x, z, dist);
    this.want.yaw = yaw;
    this.want.pitch = pitch;
  }
  // Is your creature between you and this place, or standing on it?
  behind(x, z, r) {
    const w = this.world,
      c = w.s.creature;
    if (!c) return false;
    const k = c.size * (c.big || 1);
    if (Math.hypot(c.x - x, c.z - z) < r + k * 1.1) return true;
    const o = this.ray.ray.origin,
      d = this.ray.ray.direction,
      far = Math.hypot(x - o.x, w.h(x, z) - o.y, z - o.z);
    for (const up of [0.4, 1.3, 2.2, 3.1]) {
      const px = c.x - o.x,
        py = c.y + up * k - o.y,
        pz = c.z - o.z,
        t = px * d.x + py * d.y + pz * d.z;
      if (t > 1 && t < far && Math.hypot(px - d.x * t, py - d.y * t, pz - d.z * t) < k * 1.25 + r * 0.3) return true;
    }
    return false;
  }
  // Go and look at something small, from whichever side no tree or house is in front of it.
  seeTo(x, z, dist) {
    // An upright phone sees only a narrow strip, so it stands further back, to keep what's around the place in the picture.
    if (dist > 24) dist *= Math.max(1, Math.min(1.6, (0.8 * innerHeight) / innerWidth));
    const w = this.world,
      p = Math.max(0.5, this.want.pitch),
      y = w.h(x, z) + 0.5,
      L = [
        ...w.s.things.filter((e) => e.kind === 'tree' && !e.gone).map((e) => [e, 1.6 * e.size, 5 * e.size]),
        ...w.s.buildings.filter((b) => !b.gone).map((b) => [b, 2.4, 3.6]),
      ];
    const hides = (yaw) => {
      const a = Math.sin(yaw) * Math.cos(p),
        b = Math.cos(yaw) * Math.cos(p),
        c = Math.sin(p);
      return L.some(([e, r, h]) => {
        for (let d = 1; d < dist; d += 1)
          if (Math.hypot(x + a * d - e.x, z + b * d - e.z) < r && y + c * d < w.h(e.x, e.z) + h) return true;
        return false;
      });
    };
    this.flyTo(x, z, dist);
    this.want.pitch = p;
    for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1])
      if (!hides(this.want.yaw + t)) {
        this.want.yaw += t;
        return true;
      }
    this.want.pitch = 1.05;
    return false;
  }
  flyTo(x, z, dist) {
    const c = this.world?.s.creature;
    this.follow = !!c && c.x === x && c.z === z; // it may walk on before you get there, so go with it
    this.want.x = x;
    this.want.z = z;
    if (dist) this.want.dist = dist;
  }

  key(e) {
    if (this.g.ui.settings.key(e)) return;
    if (e.code === 'Escape' && this.g.ui.escape()) return;
    if (e.target.matches?.('input, textarea') || !this.g.playing) return;
    if (
      !this.g.ui.panels.open &&
      (this.g.ui.home.key(e) || this.g.ui.knots.key(e) || this.g.ui.dream.key(e) || this.g.ui.small.key(e))
    )
      return;
    const L = letter(e);
    if (L === 'p' && this.g.ui.panels.open && document.querySelector('.donecard')) return void this.g.ui.panels.close();
    if (L === 't' && this.g.ui.panels.open && this.g.ui.panels.charting) return void this.g.ui.panels.close();
    if (this.g.ui.shaper.key(e)) return;
    if (e.code === 'Escape') {
      if (this.g.paused) this.g.ui.toggleMenu();
      else if (this.casting && !this.world.s.trial?.ask) this.setCasting(false);
      else if (this.world.hand.charge) this.world.hand.charge = this.world.hand.whelk = null;
      else if (this.g.ui.closeMind()) return;
      else this.g.ui.toggleMenu();
      return;
    }
    if (this.g.paused || e.ctrlKey || e.metaKey || e.altKey || pressing(e)) return;
    this.keys.add(e.code);
    this.g.wake();
    if (e.repeat) return;
    if (this.g.ui.bouts.key(e)) return;
    const w = this.world,
      c = w.s.creature,
      order = Object.keys(MIRACLES),
      digit = Number(/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] || 0),
      n = digit && digit + (e.shiftKey ? 9 : 0);
    if (e.code === 'Space') {
      e.preventDefault();
      e.target.blur?.();
      this.setCasting(!this.casting);
    } else if (n >= 1 && n <= order.length) this.g.pickMiracle(order[n - 1]);
    else if (L === 'c') this.call();
    else if (L === 'v' && c) this.follow = !this.follow;
    else if (L === 'm') this.g.ui.toggleMind();
    else if (L === 't') this.g.ui.panels.chart();
    else if (L === 'h') this.g.ui.home.enter();
    else if (L === 'p') this.g.ui.panels.sofar();
    else if (L === 'g' || L === 'b') {
      const sign = L === 'g' ? 1 : -1;
      const at = this.active && this.hit,
        little = this.g.ui.little;
      if (at?.type === 'kin')
        little.kin.judge(at.e, sign); // somebody else's, so yours learns nothing from it
      else if (at?.type !== 'little' || !little.judge(sign)) this.judge(sign);
    }
  }
  // Where the pointer is. Pointing at a giant means the giant, not the ground behind it.
  spot() {
    const h = this.hit;
    return h?.type === 'titan'
      ? { x: h.e.x, y: h.e.y, z: h.e.z }
      : this.ground || this.onPlane(this.mouse.x, this.mouse.y, 0);
  }
  call(at) {
    const p = at || this.spot();
    if (this.world.s.creature && p) {
      callCreature(this.world, p.x, p.z);
      this.world.fx('spark', p.x, p.z);
    }
  }
  judge(sign) {
    const w = this.world,
      c = w.s.creature;
    if (!c) return;
    feedback(w, sign);
    w.fx(sign > 0 ? 'hearts' : 'cross', c.x, c.z, { y: c.y + 2.6 * c.size });
  }

  look() {
    const r = this.aim(this.mouse.x, this.mouse.y),
      w = this.world,
      o = r.origin,
      d = r.direction;
    const res = w.pick(o.x, o.y, o.z, d.x, d.y, d.z);
    this.ground = res.ground;
    this.hit = res.hit;
    if (w.hand.hold && this.hit?.id === w.hand.hold) this.hit = null;
  }

  // The ring on the ground: where a held thing will land, how far a miracle will spread, or what you're about to pick up.
  aimAt(held, hit, w, h, tx, tz) {
    if (held) return { x: h.x, z: h.z, r: 1.3, kind: 'drop' };
    if (w.hand.charge) {
      const p = this.spot();
      return (
        p && {
          x: p.x,
          z: p.z,
          r: MIRACLES[w.hand.charge].spread || 5,
          kind:
            w.canTouch(p.x, p.z) || usingWhelk(w) || ['fireball', 'mighty'].includes(w.hand.charge) ? 'cast' : 'far',
        }
      );
    }
    const e = hit.e;
    return {
      x: e.x,
      z: e.z,
      r: { store: 3.6, trial: 2.6, glyph: 1.9 }[hit.type] || (e.kind === 'boulder' ? 2.4 : 1.1),
      kind: w.canTouch(e.x, e.z) || e.kind === 'whelk' || e.kind === 'ball' ? 'pick' : 'far',
    };
  }

  // Is your creature standing in front of something you're meant to hit, or are being shown? Then it goes see-through, and stays so a moment longer.
  hides(dt) {
    const T = this.world.s.trial,
      aims = T?.targets || T?.pins || this.g.ui.little.shown,
      c = this.world.s.creature;
    if (!aims || !c) return false;
    const o = this.g.view.camera.position,
      k = c.size * (c.big || 1),
      hidden = aims.some((a) => {
        const dx = a.x - o.x,
          dz = a.z - o.z,
          f = ((c.x - o.x) * dx + (c.z - o.z) * dz) / (dx * dx + dz * dz || 1),
          y = (a.y ?? this.world.h(a.x, a.z)) + 1;
        if (f < 0.05 || f > 1) return false;
        const up = o.y + (y - o.y) * f - c.y;
        return Math.hypot(o.x + dx * f - c.x, o.z + dz * f - c.z) < 1.1 * k + 1.2 && up < 3.3 * k && up > -1;
      });
    this.hid = hidden ? 1 : Math.max(0, (this.hid || 0) - dt);
    return this.hid > 0;
  }
  placeCamera() {
    const c = this.cam,
      cam = this.g.view.camera,
      w = this.world;
    // Rise over any hill between the camera and what it's looking at.
    let need = c.pitch;
    for (let i = 3; i <= 10; i++) {
      const r = (c.dist * Math.cos(c.pitch) * i) / 10,
        up = w.h(c.focus.x + Math.sin(c.yaw) * r, c.focus.z + Math.cos(c.yaw) * r) + 1.5 - c.focus.y;
      need = Math.max(need, Math.atan2(up, r));
    }
    this.lift = damp(this.lift || 0, Math.min(1.4, need) - c.pitch, 6, 1 / 60);
    const pitch = c.pitch + this.lift,
      cp = Math.cos(pitch);
    cam.position.set(
      c.focus.x + Math.sin(c.yaw) * cp * c.dist,
      c.focus.y + Math.sin(pitch) * c.dist,
      c.focus.z + Math.cos(c.yaw) * cp * c.dist,
    );
    const g = Math.max(0, w.h(cam.position.x, cam.position.z)) + 2;
    if (cam.position.y < g) cam.position.y = g;
    cam.lookAt(c.focus);
    cam.updateMatrixWorld();
  }

  // Watch something you've thrown: the ball until the game of catch is over, or a stone out over the sea and back again.
  watch(e, home = false) {
    if (this.follow) return;
    const q = this.want;
    this.chase = {
      e,
      home: home && { x: q.x, z: q.z },
      x: this.handPos.x,
      z: this.handPos.z,
      dist: this.chase?.dist ?? q.dist,
      t: 0,
      still: 0,
    };
  }
  keepUp(dt, busy) {
    const ch = this.chase,
      q = this.want;
    if (!ch) return;
    if (this.mode === 'hold') {
      ch.x = this.handPos.x;
      ch.z = this.handPos.z;
      ch.still = 0;
      return;
    } // never slide the view under something being held
    if (busy || this.follow || (this.world.get(ch.e.id) !== ch.e && !ch.home)) {
      this.chase = null;
      return;
    }
    ch.t += dt;
    const e = ch.e,
      gone = e.gone || this.world.get(e.id) !== e;
    const cr = this.world.s.creature,
      playing = !ch.home && cr?.plan?.id === 'play_ball';
    if (gone || (e.mode === 'rest' && !playing)) ch.still += dt;
    else ch.still = 0;
    const k = Math.min(1, dt * 2.6);
    if (ch.still > (ch.home ? 1.4 : 3) || ch.t > 40) {
      if (ch.home) {
        q.x = ch.home.x;
        q.z = ch.home.z;
      }
      q.dist = ch.dist;
      this.chase = null;
      return;
    }
    // A stone is followed closely. For the ball, keep the whole game in view.
    if (ch.home) {
      q.x += (e.x - q.x) * k * 1.6;
      q.z += (e.z - q.z) * k * 1.6;
      q.dist += (Math.min(ch.dist, 30) - q.dist) * k;
    } else {
      const P = [e, ch, ...(playing ? [cr] : [])],
        X = P.map((p) => p.x),
        Z = P.map((p) => p.z),
        x0 = Math.min(...X),
        x1 = Math.max(...X),
        z0 = Math.min(...Z),
        z1 = Math.max(...Z),
        span = Math.hypot(x1 - x0, z1 - z0);
      q.x += ((x0 + x1) / 2 - q.x) * k;
      q.z += ((z0 + z1) / 2 - q.z) * k;
      q.dist += (clamp(span * 1.25, ch.dist, 64) - q.dist) * k;
    }
  }
  update(dt) {
    if (this.stuck && !this.world?.hand.hold) {
      this.stuck = this.letGo = false; // eaten, or taken away
      if (this.mode === 'hold') this.mode = null;
    }
    const w = this.world,
      q = this.want,
      c = this.cam,
      m = this.mouse,
      K = this.keys,
      cr0 = w.s.creature;
    if (this.active) {
      let f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0),
        s = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0),
        v = q.dist * 0.85 * dt;
      // Carrying something, you can also lean on the edge of the screen.
      if (this.mode === 'hold') {
        // For a finger the edge starts further in, clear of the phone's own swipes, and from high up it goes no faster than you can follow.
        const own = byFinger(),
          [rim, deep] = own ? [58, 40] : [44, 30],
          slow = own && v ? Math.min(1, (42 * dt) / v) : 1,
          lean = (at, size) => (clamp((at - (size - rim)) / deep) - clamp((rim - at) / deep)) * slow;
        f = clamp(f - lean(m.y, innerHeight), -1, 1);
        s = clamp(s + lean(m.x, innerWidth), -1, 1);
      }
      if (f || s) {
        q.x -= (Math.sin(q.yaw) * f - Math.cos(q.yaw) * s) * v;
        q.z -= (Math.cos(q.yaw) * f + Math.sin(q.yaw) * s) * v;
        this.follow = false;
        this.bump('move', dt);
      }
      const turn = (K.has('KeyQ') ? 1 : 0) - (K.has('KeyE') ? 1 : 0);
      if (turn) {
        q.yaw += turn * dt * 1.6;
        this.bump('turn', dt);
      }
      if (K.has('Equal') || K.has('KeyR')) this.zoom(1 - dt * 1.2);
      if (K.has('Minus') || K.has('KeyF')) this.zoom(1 + dt * 1.2);
      if (this.mode === 'pan') this.follow = false;
      this.keepUp(dt, f || s || turn || this.mode === 'pan');
      // Dressing up: keep the creature in the clear half of the screen, beside the wardrobe.
      if (f || s || this.mode === 'pan') this.fitting = false;
      if (this.fitting && cr0 && !this.follow) {
        const k = Math.min(1, dt * 5),
          r = innerWidth > 980 ? q.dist * 0.24 : 0;
        q.x += (cr0.x + Math.cos(q.yaw) * r - q.x) * k;
        q.z += (cr0.z - Math.sin(q.yaw) * r - q.z) * k;
      }
      const cr = w.s.creature;
      if (this.follow && cr) {
        q.x = cr.x;
        q.z = cr.z;
      }
      q.x = clamp(q.x, -115, 115);
      q.z = clamp(q.z, -115, 115);
    }
    // Growing back from being small, everything eases in slowly at first.
    this.soft = Math.max(0, (this.soft || 0) - dt / 1.3);
    const R = 1 - 0.72 * this.soft;
    if (this.g.view.camera.fov !== 46) {
      const v = this.g.view.camera;
      v.fov = Math.abs(v.fov - 46) < 0.05 ? 46 : damp(v.fov, 46, 6 * R, dt);
      v.updateProjectionMatrix();
    }
    c.focus.x = damp(c.focus.x, q.x, 9 * R, dt);
    c.focus.z = damp(c.focus.z, q.z, 9 * R, dt);
    c.focus.y = damp(
      c.focus.y,
      Math.max(0, w.h(c.focus.x, c.focus.z)) +
        (w.s.tussle
          ? 0.95 * w.s.tussle.foe.size - Math.max(0, 205 / innerHeight - 0.24) * this.want.dist * 0.6
          : this.follow && w.s.creature
            ? 1.5 * w.s.creature.size
            : 1),
      5,
      dt,
    );
    c.dist = damp(c.dist, q.dist, 9 * R, dt);
    c.yaw = dampAngle(c.yaw, q.yaw, 12, dt);
    c.pitch = damp(c.pitch, q.pitch, 12 * R, dt);
    this.placeCamera();
    m.speed = damp(m.speed, Math.hypot(m.x - m.px, m.y - m.py) / Math.max(dt, 1e-3), 26, dt);
    const sx = (m.x - m.px) / Math.max(dt, 1e-3);
    m.px = m.x;
    m.py = m.y;
    this.swing = damp(this.swing, -sx * 0.0005, 10, dt);

    if (this.press) this.press.t += dt;
    this.look();
    this.veil =
      (this.hit?.type === 'door' && this.hit.e.open && this.behind(this.hit.e.x, this.hit.e.z, 1.5)) || this.hides(dt);
    const sh = this.g.ui.shaper;
    sh.tick(dt);
    if (this.g.view) this.g.view.veil = this.veil;
    if (sh.working) this.hit = null;
    else if (sh.hover) this.hit = sh.hover;
    const h = this.handPos,
      hit = this.hit,
      k = (this.scale = clamp(c.dist * 0.05, 0.75, 5)),
      held = w.hand.hold,
      o = this.ray.ray.origin,
      d = this.ray.ray.direction;
    let tx,
      ty,
      tz,
      mode = 'open',
      reach;
    const grabbable = hit && ['thing', 'folk', 'store', 'glyph', 'shell', 'trial'].includes(hit.type),
      far = this.ground?.t ?? (d.y < 0 ? -o.y / d.y : 120);
    const small = !held && !this.casting && !w.hand.charge && this.g.ui.little.soft(hit);
    if (small || (!held && (hit?.type === 'creature' || hit?.type === 'egg') && !this.casting && !w.hand.charge)) {
      const e = small || hit.e,
        cy = small ? small.y : hit.type === 'egg' ? w.h(e.x, e.z) + 1.5 : e.y + 1.6 * e.size * (e.big || 1),
        R = small ? small.r : hit.type === 'egg' ? 1.3 : 0.9 * e.size * (e.big || 1);
      const t = (reach = Math.max(1, (e.x - o.x) * d.x + (cy - o.y) * d.y + (e.z - o.z) * d.z - R));
      tx = o.x + d.x * t;
      ty = o.y + d.y * t;
      tz = o.z + d.z * t;
      mode = 'stroke';
    } else {
      let p = this.ground || this.onPlane(m.x, m.y, 0) || h,
        up = 0;
      // Holding something over the creature or a building means there, not the ground behind it. A flick is left alone.
      if (held && hit && m.speed < 350 && (hit.type === 'creature' || hit.type === 'store' || hit.type === 'house')) {
        const e = hit.e,
          n = Math.hypot(o.x - e.x, o.z - e.z) || 1,
          r = hit.type === 'creature' ? 1.5 * e.size * (e.big || 1) : 3.2;
        const x = e.x + ((o.x - e.x) / n) * r,
          z = e.z + ((o.z - e.z) / n) * r;
        p = { x, y: w.h(x, z), z };
        up = 0.5;
      }
      tx = p.x;
      tz = p.z;
      ty = Math.max(0, p.y) + (held ? 1.9 + up : 0.7 * k + (grabbable ? 1.3 : 0.5));
      mode = held
        ? 'grip'
        : this.casting || w.hand.charge
          ? 'cast'
          : grabbable
            ? 'ready'
            : this.mode === 'pan' || this.mode === 'shape'
              ? 'grip'
              : sh.working
                ? 'ready'
                : 'open';
      // Hover in front of whatever is being pointed at, or just above the ground.
      const big = hit && !grabbable ? 2.4 : hit?.type === 'store' ? 2.6 : 0.8;
      reach = far - (0.55 * k + 0.4) / Math.max(0.35, -d.y);
      if (hit && !held)
        reach = Math.min(
          reach,
          (hit.e.x - o.x) * d.x +
            ((hit.e.y ?? w.h(hit.e.x, hit.e.z)) + (big > 1 ? 1.6 : 0.6) - o.y) * d.y +
            (hit.e.z - o.z) * d.z -
            big -
            0.35 * k,
        );
    }
    if (this.landed) {
      // It starts where the finger came down. However far the finger has got since (a whole flick, on a slow phone) is movement.
      const a = this.onPlane(this.landed.x, this.landed.y, ty);
      h.set(a ? a.x : tx, ty, a ? a.z : tz);
      w.hand.x = h.x;
      w.hand.y = h.y;
      w.hand.z = h.z;
      this.landed = null;
    }
    if (this.mode !== 'orbit') {
      h.x = damp(h.x, tx, 26, dt);
      h.y = damp(h.y, ty, 18, dt);
      h.z = damp(h.z, tz, 26, dt);
    }
    w.moveHand(h.x, h.y, h.z, dt);

    if (this.mode === 'egg' && this.active && m.speed > 25) {
      w.rubEgg(dt);
      if (w.s.egg) {
        if (Math.random() < 0.35) w.fx('spark', w.s.egg.x, w.s.egg.z, { y: h.y });
      } else this.mode = 'none';
    }
    this.g.ui.little.drag(this, dt);
    // It waits for an open hand, and holds still under one that strokes it. The first moment could still turn out to be a swat.
    const pat = this.mode === 'stroke' && this.active && w.s.creature;
    if (pat) w.hand.touch = w.s.t + 0.35;
    else if (mode === 'stroke' && hit?.type === 'creature' && !this.mode) w.hand.over = w.s.t + 0.35;
    w.hand.pat = pat && this.press.t > 0.35;
    if (pat) {
      const cr = w.s.creature,
        near = hit?.type === 'creature' || dist2(h.x, h.z, cr.x, cr.z) < cr.size * 2;
      if (this.press.t > 0.35 && near && m.speed > 18) {
        this.strokeT += dt;
        this.g.ui.little.stroked(dt);
        if (Math.random() < 0.15) w.fx('hearts', h.x, h.z, { y: h.y });
        if (this.strokeT > 0.85) {
          this.strokeT = 0;
          feedback(w, 0.55);
        }
      }
    }
    // The middle of the palm sits exactly on the pointer. Only how far away it hovers is smoothed, so it never lags.
    // With something in it, the hand goes where the thing is: over the spot it will land on.
    this.reach = damp(this.reach ?? reach, clamp(reach, 2, Math.max(2, far - 0.3)), 20, dt);
    this.full = damp(this.full || 0, held ? 1 : 0, 18, dt);
    // Building something, it's smaller and sits below the piece, so you can see what you're putting down.
    const piece = sh.working && sh.tool === 'put' ? sh.radius : 0;
    this.lay = damp(this.lay || 0, piece ? 1 : 0, 14, dt);
    if (piece) this.room = piece;
    // Stroking by finger: it's smaller and reaches in from below, so you can see the face you're making happy. When the
    // finger lifts, it gets right out of the way.
    this.under = damp(this.under || 0, mode === 'stroke' && byFinger() ? 1 : 0, 12, dt);
    this.gone = damp(this.gone || 0, this.fingers.size ? 0 : 1, 7, dt);
    const V = this.g.hand,
      S = k * 1.65 * (1 - 0.42 * this.lay) * (1 - 0.4 * this.under),
      tilt = (mode === 'stroke' ? -0.25 : held ? 0.25 : 0) - clamp(1.05 - c.pitch, 0, 0.85) * (held ? 0.25 : 1); // seen from low down, the hand lifts its fingers so it still looks like a hand
    V.group.visible = m.inside;
    V.group.rotation.y = c.yaw + Math.PI;
    V.group.scale.setScalar(S);
    V.update(dt, { align: w.s.god.align, mode, charge: this.casting ? 'any' : w.hand.charge, tilt, swing: this.swing });
    V.palm((this.palm ||= new THREE.Vector3()));
    V.group.position.copy(o).addScaledVector(d, this.reach).lerp(h, this.full).sub(this.palm);
    // Carrying something, the fingertips hold it, so the hand sits just below it on the screen. It keeps out of the way while a creature hatches, too.
    if (this.shy > 0) this.shy = grabbable ? 0 : this.shy - dt;
    this.aside = damp(this.aside || 0, this.shy > 0 ? 1 : 0, 9, dt);
    const off = Math.max(this.full * 0.8, this.aside);
    if (off > 0.001) {
      const g = V.group.position,
        y = c.yaw;
      g.x += Math.sin(y) * S * off * 0.85;
      g.z += Math.cos(y) * S * off * 0.85;
      g.addScaledVector(up3.setFromMatrixColumn(this.g.view.camera.matrixWorld, 1), -0.3 * S * off);
    }
    if (this.under > 0.001)
      V.group.position.addScaledVector(
        up3.setFromMatrixColumn(this.g.view.camera.matrixWorld, 1),
        -S * this.under * (1.1 + 1.6 * this.gone),
      );
    if (this.lay > 0.001) {
      const g = V.group.position,
        y = c.yaw,
        out = (this.room * 0.75 + S * 0.7) * this.lay;
      g.x += Math.sin(y) * out;
      g.z += Math.cos(y) * out;
    }
    this.g.view.aim(
      held || (grabbable && this.active) || w.hand.charge ? this.aimAt(held, hit, w, h, tx, tz) : sh.ring(),
      k,
    );
    if (w.hand.charge && Math.random() < 0.5) {
      const g = V.group.position;
      w.fx('spark', g.x + this.palm.x, g.z + this.palm.z, { y: g.y + this.palm.y - 0.3 * k });
    }
  }
}
