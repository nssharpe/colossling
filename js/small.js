// Going small: what the keys and the mouse do down there, where the camera goes, and the few words on the screen.
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp } from './util.js';
import { WalkerView } from './view/walkerView.js';
import { canShrink, shrink, growBack, getOn, getOff, bellow, beadsOf, hasBead, beadCount, startHide, BEADS } from './sim/small.js';
import { callCreature, bulk } from './sim/creature.js';
import { folkThought } from './sim/village.js';

const $ = (s, r = document) => r.querySelector(s), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const SMALL_HTML = `<div id="small" hidden><header class="panel"><b class="where"></b><span class="beads"></span></header><div class="count" hidden><p>No peeking!</p><b></b></div><section class="game panel" hidden></section><section class="chat panel" hidden></section>
  <footer><div class="keys panel"></div><button class="big go" data-s="out">Grow back <kbd>X</kbd></button></footer></div>`;
const TOLD = 'colossling:small'; // whether this browser has seen the first instructions

export class Small {
  constructor(ui, game) { this.ui = ui; this.g = game; this.on = false; this.keys = new Set(); this.ptr = null; this.cam = { yaw: 0, pitch: 0.24, dist: 6, d: 6, x: 0, y: 0, z: 0 }; this.k = 1; this.t = 0; }
  get w() { return this.g.world; }
  get ready() { return !!this.w && canShrink(this.w); }
  hook() {
    $('#smallbtn').onclick = () => this.enter(); const el = $('#small'); el.onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) this.act(b.dataset.s, b.dataset.v); };
    const c = $('#scene'); c.addEventListener('pointerdown', (e) => this.down(e)); addEventListener('pointermove', (e) => this.drag(e)); addEventListener('pointerup', (e) => this.lift(e)); addEventListener('pointercancel', (e) => this.lift(e)); c.addEventListener('wheel', (e) => { if (this.on) this.cam.dist = clamp(this.cam.dist * Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), 2.6, 15); });
    addEventListener('blur', () => { this.keys.clear(); this.ptr = null; }); addEventListener('keyup', (e) => this.keys.delete(e.code));
  }
  listen(w) { w.on('small', (e) => { if (this.g.world === w) this.news(e); }); }

  enter(at) {
    const g = this.g, w = this.w; if (this.on || !g.playing || g.paused || g.sailing || (w.s.won && !w.s.won.seen)) return; if (!this.ready) return this.ui.toast(w.s.tussle || w.s.trial ? 'Finish this first.' : 'Finish your first lessons, and then you can go small.', 'plain');
    const C = g.controls, p = at || (C.ground && C.mouse.inside && C.mouse.onLand !== false ? C.ground : C.cam.focus); C.cancel(); C.setCasting(false); this.ui.closeMind(); this.ui.shaper.putBack?.();
    if (!shrink(w, p.x, p.z)) return; const m = w.small, v = g.view.camera; this.body ||= new WalkerView(g.view.scene); this.on = true; this.k = 0; this.from = { p: v.position.clone(), q: v.quaternion.clone() }; Object.assign(this.cam, { yaw: m.ry + Math.PI, pitch: 0.24, dist: 6, d: 6, x: m.x, y: m.y + 1.1, z: m.z }); this.keys.clear(); this.ptr = null; this.said = null;
    document.body.classList.add('small'); $('#small').hidden = false; $('#small .chat').hidden = $('#small .game').hidden = $('#small .count').hidden = true; g.sound('whoosh'); this.line = ''; this.draw(); document.activeElement?.blur?.();
    let told; try { told = localStorage.getItem(TOLD); } catch { /* no memory, so say it again */ } if (!told) { this.say('You', 'Walk with W A S D, or hold the mouse on the ground. Drag to look around. Somebody very large is probably watching.', 9); try { localStorage.setItem(TOLD, '1'); } catch { /* fine */ } }
  }
  leave() { if (this.on && this.w.small) growBack(this.w); else this.gone(); }
  gone(at) { // big again, looking down at where you were
    if (!this.on) return; this.on = false; this.body?.hide(); document.body.classList.remove('small'); $('#small').hidden = true; const C = this.g.controls, cam = this.g.view.camera; cam.fov = 46; cam.updateProjectionMatrix(); this.g.view.clip = null; this.g.view.small = false;
    if (at) { C.follow = false; Object.assign(C.want, { x: at.x, z: at.z, dist: 30, yaw: this.cam.yaw, pitch: 0.62 }); Object.assign(C.cam, { dist: 9, yaw: this.cam.yaw, pitch: 0.35 }); C.cam.focus.set(at.x, this.w.h(at.x, at.z), at.z); this.g.sound('whoosh'); }
  }
  reset() { if (this.w) this.w.small = null; this.gone(); }

  // ---- hands on
  key(e) {
    if (!this.on) { if (e.code === 'KeyX' && !e.repeat && !e.ctrlKey && !e.metaKey && !this.g.paused && this.ready && !this.g.controls.casting) { this.enter(); return true; } return false; }
    if (this.g.paused || e.ctrlKey || e.metaKey || e.altKey) return false; if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault(); this.keys.add(e.code); this.g.wake(); if (e.repeat) return true;
    if (e.code === 'Escape' || e.code === 'KeyX') { if (!$('#small .chat').hidden && this.ask) this.shut(); else this.leave(); } else if (e.code === 'Space') this.w.small.hop = true; else if (e.code === 'KeyE' || e.code === 'Enter') this.act('use'); else if (e.code === 'KeyC') this.act('call'); else if (e.code === 'KeyR') this.act('roar'); else if (e.code === 'KeyY' && this.ask) this.act('yes'); return true;
  }
  down(e) { if (!this.on || this.g.paused) return; this.g.wake(); e.currentTarget.setPointerCapture?.(e.pointerId); this.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: 0, look: e.button !== 0, go: false }; }
  drag(e) { const p = this.ptr; if (!this.on || !p || e.pointerId !== p.id) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (!p.go && Math.hypot(p.x - p.x0, p.y - p.y0) > 7) p.look = true; if (p.look) { this.cam.yaw -= dx * 0.0062; this.cam.pitch = clamp(this.cam.pitch + dy * 0.0045, -0.42, 1.25); this.free = 1.6; } }
  lift(e) { const p = this.ptr; if (!p || e.pointerId !== p.id) return; if (this.on && !p.look && !p.go && p.t < 0.25) this.poke(p); this.ptr = null; }
  // A quick click: on whatever is close, if that's where you clicked. Otherwise walk there.
  poke(p) { const m = this.w.small, n = m.near; if (n) { const s = this.g.onScreen(n.x, this.w.h(n.x, n.z) + 1, n.z); if (s && Math.hypot(s.x - p.x, s.y - p.y) < 170) return this.act('use'); } const q = this.spot(p); if (q) this.to = { ...q, t: 6 }; }
  spot(p) { const C = this.g.controls, r = C.aim(p.x, p.y), w = this.w; let y = this.w.small.y; for (let i = 0; i < 4; i++) { const t = (y - r.origin.y) / (r.direction.y || -1e-6); if (t < 0 || t > 90) return i ? null : { x: r.origin.x + r.direction.x * 40, z: r.origin.z + r.direction.z * 40 }; const x = r.origin.x + r.direction.x * t, z = r.origin.z + r.direction.z * t; y = Math.max(0, w.h(x, z)); if (i === 3) return { x, z }; } return null; }

  act(k, v) {
    const g = this.g, w = this.w, m = w.small, c = w.s.creature; if (!m) return; if (k === 'out') return this.leave(); if (k === 'hop') { m.hop = true; return; } if (k === 'roar') { if (m.ride) bellow(w); return; }
    if (k === 'call') { if (m.ride || m.game) return; callCreature(w, m.x, m.z); g.sound('call'); this.body.hello(); return; } if (k === 'shut') return this.shut(); if (k === 'yes') { const a = this.ask; this.shut(); if (a) startHide(w, a); return; }
    if (k !== 'use') return; if (m.ride) return getOff(w); const n = m.near; if (!n) return; if (n.k === 'ride') { getOn(w); return; }
    const f = n.f, T = Math.atan2(m.x - f.x, m.z - f.z); f.ry = T; m.ry = T + Math.PI; this.body.hello(); this.body.nod = 1; this.talk(f);
  }
  // Somebody has something to say, and some of them want a game.
  talk(f) {
    const w = this.w, s = w.s, v = s.villages.find((o) => o.id === f.vid), scared = s.god.align < -0.35, game = !w.small.game && f.st !== 'flee' && !f.lost && !scared; let t = folkThought(w, f); g_say(this.g, f); const again = this.said === f.id; this.said = f.id;
    if (again || t === 'Hmm.' || t === 'Lovely day.') t = pickLine(s, f, w);
    this.say(f.name, t, 7, game ? v : null);
  }
  say(who, text, sec = 5, v) { const el = $('#small .chat'); this.ask = v?.id || null; el.innerHTML = `<h2>${esc(who)}</h2><p>${esc(text)}</p>${v ? `<div class="row"><button class="big go" data-s="yes">Play hide and seek <kbd>Y</kbd></button></div>` : ''}`; el.hidden = false; this.chatT = sec; }
  shut() { $('#small .chat').hidden = true; this.ask = null; this.chatT = 0; }

  news(e) {
    const g = this.g, w = this.w, c = w.s.creature, me = c?.name, say = (t, k) => this.ui.toast(t, k);
    if (e.st === 'out') this.gone(e); else if (e.st === 'hum') g.sound('sprout', { x: e.x, z: e.z, v: 0.5 + e.near * 1.3 });
    else if (e.st === 'bead') { g.sound(e.n === BEADS ? 'medal' : 'ding'); say(e.n === BEADS ? `That’s all ${BEADS} beads on ${w.isle.name}!` : e.all === 1 ? 'A lost bead! There are seven on every island. They hum when you’re close.' : `A bead! ${e.n} of ${BEADS} on ${w.isle.name}.`, 'good'); this.line = ''; }
    else if (e.st === 'on') { this.cam.pitch = 0.3; say(`You’re riding ${me}! Steer with W A S D.`, 'good'); } else if (e.st === 'off') { if (e.why) say(e.why === 'hungry' ? `${me} is too hungry to carry you. Find it something to eat.` : `${me} is worn out and sits you down.`, 'plain'); }
    else if (e.st === 'thump') { this.shake = clamp(0.1 + e.b * 0.08, 0.1, 0.55); g.view.thump = { x: e.x, z: e.z, r: 6 + e.b * 3, t: 0 }; }
    else if (e.st === 'nowhere') say('There’s nothing to hide behind here. Try another village.', 'plain'); else if (e.st === 'count') { this.pals = e; $('#small .count').hidden = false; this.shut(); } else if (e.st === 'seek') { $('#small .count').hidden = true; g.sound('call'); if (e && w.small.game.pet) say(`${me} is hiding too.`, 'plain'); }
    else if (e.st === 'giggle') g.sound('giggle', { x: e.x, z: e.z, v: 1.5 }); else if (e.st === 'found') { g.sound(e.pet ? 'hello' : 'giggle'); g.sound('ding'); if (e.pet) say(`You found ${me}! It can’t think how.`, 'good'); }
    else if (e.st === 'won') { g.sound('medal'); g.sound('cheer'); say(`You found everybody in ${clock(e.t)}!${e.best && !e.first ? ' That’s your best yet here.' : ''}`, 'good'); } else if (e.st === 'left') say('You went home in the middle of the game. They’re still hiding, probably.', 'plain');
  }

  // ---- every frame, in place of the big hand's controls
  update(dt) {
    const g = this.g, w = this.w, m = w.small, K = this.keys, q = this.cam, v = g.view.camera; if (!m) { this.gone(); return; } this.t += dt; this.k = Math.min(1, this.k + dt / 1.1); const P = this.ptr;
    const c = w.s.creature, big = m.ride ? bulk(c) : 0;
    // Which way to go, seen from the camera.
    let f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0), s = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0), gx = -(Math.sin(q.yaw) * f - Math.cos(q.yaw) * s), gz = -(Math.cos(q.yaw) * f + Math.sin(q.yaw) * s), run = K.has('ShiftLeft') || K.has('ShiftRight'); if (f || s) this.to = null;
    if (P && !P.look) { P.t += dt; if (P.t > 0.22) P.go = true; if (P.go) { const a = this.spot(P); if (a) { const dx = a.x - m.x, dz = a.z - m.z, d = Math.hypot(dx, dz); if (d > 0.5) { gx = dx / d; gz = dz / d; run = d > (m.ride ? 16 : 7); } } this.to = null; } }
    if (this.to) { const dx = this.to.x - m.x, dz = this.to.z - m.z, d = Math.hypot(dx, dz); this.to.t -= dt; if (d < 0.6 + big || this.to.t < 0) this.to = null; else { gx = dx / d; gz = dz / d; run = d > 9; } }
    if (this.k < 0.75 || (m.game && m.game.t < 0)) gx = gz = 0; const n = Math.hypot(gx, gz); m.go = n > 0.01 ? { x: gx / Math.max(1, n), z: gz / Math.max(1, n), run } : { x: 0, z: 0, run: false };
    const turn = (K.has('KeyQ') ? 1 : 0); if (turn) { q.yaw += dt * 2; this.free = 1; }
    // The camera swings round behind you as you walk, unless you've just turned it yourself.
    this.free = Math.max(0, (this.free || 0) - dt); if (n > 0.01 && !this.free && !P?.go) { const back = m.ry + Math.PI, off = Math.atan2(Math.sin(back - q.yaw), Math.cos(back - q.yaw)); if (Math.abs(off) < 2.5) q.yaw += off * Math.min(1, dt * (m.ride ? 1 : 1.25)); }
    const tall = m.ride ? big * 2.9 : 1.15, want = (m.ride ? q.dist * 0.75 + big * 5.2 : q.dist); q.x = damp(q.x, m.x, 14, dt); q.z = damp(q.z, m.z, 14, dt); q.y = damp(q.y, (m.ride ? c.y : m.y) + tall, m.up ? 5 : 10, dt);
    const free = this.room(q, want); q.d = free < q.d ? damp(q.d, free, 18, dt) : damp(q.d, free, 3, dt); const cp = Math.cos(q.pitch), at = this.at ||= new THREE.Vector3(); this.shake = Math.max(0, (this.shake || 0) - dt * 1.4); const sh = this.shake * Math.sin(this.t * 60);
    at.set(q.x + Math.sin(q.yaw) * cp * q.d, q.y + Math.sin(q.pitch) * q.d + sh, q.z + Math.cos(q.yaw) * cp * q.d); at.y = Math.max(at.y, Math.max(0, w.h(at.x, at.z)) + 0.55); v.position.copy(at); v.lookAt(q.x, q.y + 0.25, q.z);
    const fov = lerp(46, 58, this.k); if (this.k < 1) { const e = this.k * this.k * (3 - 2 * this.k); v.position.lerpVectors(this.from.p, at, e); const to = (this.q2 ||= new THREE.Quaternion()).copy(v.quaternion); v.quaternion.copy(this.from.q).slerp(to, e); } if (v.fov !== fov) { v.fov = fov; v.updateProjectionMatrix(); } v.updateMatrixWorld();
    // The rest of the game sees a camera like any other, close to the ground.
    const C = g.controls.cam; C.focus.set(m.x, m.y, m.z); C.dist = m.ride ? 26 + big * 3 : 24; C.yaw = q.yaw; C.pitch = 0.5; g.view.small = true; g.view.clip = { x: v.position.x, y: v.position.y, z: v.position.z, fx: q.x, fy: q.y, fz: q.z };
    if ((this.chatT = (this.chatT || 0) - dt) < 0 && !$('#small .chat').hidden) this.shut(); this.pads(dt, m); this.draw();
  }
  // After the island has been posed: put the walker in it.
  pose(dt) {
    const m = this.w?.small; if (!this.on || !m) return; const cv = this.g.view.creature; let seat = null; if (m.ride && cv) { const h = cv.b.head; h.updateWorldMatrix(true, false); const S = this.seat ||= { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }; h.matrixWorld.decompose(S.p, S.q, S.s); S.p.y += 0.62 * S.s.y; S.q.setFromAxisAngle(UP, this.w.s.creature.ry); seat = S; }
    this.body.update(dt, m, { align: this.w.s.god.align, seat, k: this.k, t: this.t }); this.body.showBeads(beadsOf(this.w), (i) => hasBead(this.w.s, this.w.s.isle, i), this.t, m);
  }
  // How far back the camera can sit before something solid is in the way.
  room(q, want) { const w = this.w, L = w.small.solids, cp = Math.cos(q.pitch), sp = Math.sin(q.pitch), dx = Math.sin(q.yaw) * cp, dz = Math.cos(q.yaw) * cp; for (let d = 1.2; d < want; d += 0.35) { const x = q.x + dx * d, y = q.y + sp * d, z = q.z + dz * d; if (y < w.h(x, z) + 0.25) return Math.max(1.5, d - 0.3); if (!w.small.ride) for (const o of L) if (o.r > 0.6 && y < o.y + o.h && Math.hypot(o.x - x, o.z - z) < o.r + 0.3) return Math.max(1.5, d - 0.35); } return want; }
  // Fingertips on the ground.
  pads(dt, m) { if (m.ride || m.up || m.move < 0.1) { this.pad = 0.1; return; } this.pad = (this.pad ?? 0) - dt * (1 + m.move * 0.48); if (this.pad < 0) { this.pad = 1; if (m.wet) this.g.sound('plop', { v: 0.25, rate: 1.3 }); else this.g.sound('patter', { v: 0.8 + m.move * 0.06 }); } }

  draw() {
    const w = this.w, m = w.small; if (!m) return; const c = w.s.creature, n = m.near, G = m.game, own = w.s.isle === 'own', k = (key, label, a) => `<button data-s="${a}"><kbd>${key}</kbd>${esc(label)}</button>`;
    const keys = m.ride ? [k('E', 'Climb down', 'use'), k('Space', 'Jump', 'hop'), k('R', 'Roar', 'roar')] : [n ? k('E', n.k === 'ride' ? `Ride ${c.name}` : `Talk to ${n.f.name}`, 'use') : '', k('Space', 'Hop', 'hop'), G ? '' : k('C', `Call ${c.name}`, 'call'), '<span><kbd>Shift</kbd>Run</span>'];
    const line = `${keys.join('')}|${beadCount(w.s, w.s.isle)}|${w.s.isle}`; if (line !== this.line) { this.line = line; $('#small .keys').innerHTML = keys.join(''); $('#small .where').textContent = w.isle.name; $('#small .beads').textContent = own ? '' : `${beadCount(w.s, w.s.isle)} of ${BEADS} beads`; }
    const el = $('#small .game'); if (!G) { el.hidden = true; $('#small .count').hidden = true; } else if (G.t < 0) $('#small .count b').textContent = Math.max(1, Math.ceil(-G.t)); else { el.hidden = false; const h = `<b>${G.got} of ${G.pals} found</b><span>${clock(G.done ? G.end : G.t)}</span>${w.s.tiny.hide[w.s.isle] ? `<span class="soft">Best ${clock(w.s.tiny.hide[w.s.isle])}</span>` : ''}`; if (h !== this.gl) { this.gl = h; el.innerHTML = h; } }
  }
}
const UP = new THREE.Vector3(0, 1, 0), clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function g_say(g, f) { g.sound('murmur', { x: f.x, z: f.z, v: 2.2, rate: f.child ? 1.35 : 0.85 + (f.look % 7) * 0.05 }); }
function pickLine(s, f, w) {
  const c = s.creature, n = c.name, a = c.align, L = [];
  if (s.god.align < -0.35) L.push('You’re… smaller than I’d been told. Please don’t squash me.', 'I didn’t see anything. I never see anything.', 'Is this a trick? It feels like a trick.');
  else L.push('You’re the hand! You look just like your statue, only with more fingers.', 'I thought you’d be taller.', 'Mind the crops, if you don’t mind, Your Handness.', 'Is it nice, being that big? Do your knees hurt? Do you have knees?');
  L.push(...(a > 0.35 ? [`${n} waved at me this morning. I waved back with both arms.`, `I fell asleep against ${n}’s foot once. Best nap of my life.`] : a < -0.35 ? [`When ${n} walks past, we all pretend to be bushes.`, `My cousin says ${n} only eats people on weekends.`] : [`I can’t make up my mind about ${n}. I don’t think ${n} can, either.`, `${n} stepped over my house yesterday. OVER it.`]));
  if (w.night) L.push('Shouldn’t hands be in bed by now?'); if (f.child) L.push('Can you do a cartwheel? I can nearly do a cartwheel.', 'I’ve got a loose tooth. Want to see?'); return L[Math.floor(Math.random() * L.length)];
}
void dampAngle; void getOff;
