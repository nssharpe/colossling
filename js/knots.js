// The cellar behind an old door: the three Knots on each island, and the box of spare ones you can take home.
import { KnotView } from './view/knotView.js';
import { KINDS, KNOTS, newKnot } from './sim/knots.js';
import { ISLES } from './sim/isles.js';
import { undoKnot, giftName, ownOpen } from './sim/unmade.js';
import { KNOT_NOTES } from './talk.js';

const $ = (s, r = document) => r.querySelector(s), IDS = Object.keys(KNOTS), ROMAN = ['First', 'Second', 'Third'], LEVELS = ['Gentle', 'Fair', 'Tricky', 'Hard', 'Dreadful'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const HOW = { glimmer: 'Click a mirror to turn it.', runnel: 'Click a stone to turn it.', mobile: 'Click a stone, then a hook, or drag it there.', slide: 'Click where to go, or use the arrow keys.', bells: 'Point at a bell to see what it’s roped to.', shade: 'Click to add a block, right-click to take one off. Dark squares still need a shadow. Red ones shouldn’t have one.', stitch: 'Drag from peg to peg, or use the arrow keys. Go back to a peg to unpick.' };
const NOISE = { glimmer: 'tick', runnel: 'plink', mobile: 'grab', slide: 'whoosh', bells: 'bell', shade: 'thud', stitch: 'tick' };
export const knotsOn = (isle) => IDS.filter((id) => KNOTS[id].isle === isle);
export const KNOT_HTML = `<div id="knot" hidden><section class="panel" aria-live="polite"></section></div>`;

export class KnotRoom {
  constructor(ui, game) { this.ui = ui; this.g = game; this.view = null; this.on = false; this.mouse = { x: innerWidth / 2, y: innerHeight / 2 }; this.inside = false; this.kept = {}; addEventListener('pointermove', (e) => this.point(e)); addEventListener('pointerup', (e) => this.drop(e)); }
  point(e) { this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (!this.on) return; this.inside = e.target.id === 'knot'; if (this.drag && this.def.f === 'stitch') { const u = this.view.pick(e.clientX, e.clientY); if (u && u.k !== this.s.p.at(-1)) this.move(u.k, true); } }
  hook() { const el = $('#knot'); el.oncontextmenu = (e) => e.preventDefault(); el.onpointerdown = (e) => { this.point(e); if (e.target === el) { const u = this.view.pick(e.clientX, e.clientY); this.view.press = 0.16; if (u) this.tap(u, e.button === 2); this.drag = e.button === 0; this.from = { x: e.clientX, y: e.clientY }; } }; el.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) this.act(b.dataset.k, b.dataset.v); }; }
  // A stone can be dragged to its hook as well as clicked there.
  drop(e) {
    const was = this.drag, f = this.from; this.drag = false; if (!was || !f || !this.on || this.def.f !== 'mobile' || !(this.view.stage.held >= 0) || Math.hypot(e.clientX - f.x, e.clientY - f.y) < 18) return;
    const u = this.view.pick(e.clientX, e.clientY); if (u) this.tap(u); else this.view.stage.held = -1;
  }
  get open() { const s = this.g.world?.s; return !!s?.creature && !!s.spots.door?.open && knotsOn(s.isle).length > 0; }
  // Made ready while the island settles in, if there's an open door on it.
  prepare() { clearTimeout(this.soon); if (!this.open) return; this.soon = setTimeout(() => { if (this.on || !this.g.playing || this.g.sailing || !this.open) return; this.build(); this.pick(this.first(), true); this.view.update(0.016, this.mouse, null, 0); this.g.renderer.compileAsync(this.view.scene, this.view.camera).catch(() => {}); }, 8000); }
  build() { if (!this.view) { this.view = new KnotView(); this.view.resize(innerWidth, innerHeight, 0, 0); } }
  first() { const s = this.g.world.s, L = knotsOn(s.isle); return L.find((id) => !s.knots[id]) || L[0]; }

  // isle: the door on this island. 'box': the spare ones at home.
  enter(box) {
    const g = this.g, s = g.world.s; if (this.on || !g.playing || g.paused || g.sailing || s.tussle) return; if (s.trial) return this.ui.toast('Finish the challenge first, or give up on it.', 'plain'); if (!box && !this.open) return;
    g.controls.cancel(); g.controls.setCasting(false); g.world.hand.charge = g.world.hand.whelk = null; this.ui.closeMind(); g.sound('door'); g.paused = this.on = true; this.box = !!box; document.body.classList.add('knotting'); this.build(); const el = $('#knot'); el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); this.inside = true;
    if (box) this.spare(this.last?.[0] || 'glimmer', this.last?.[1] || 0); else this.pick(this.first()); $('#knot [data-k="out"]')?.focus({ preventScroll: true });
  }
  leave(then) { if (!this.on) return; this.on = false; document.body.classList.remove('knotting'); $('#knot').hidden = true; this.g.paused = false; this.g.sound('door'); this.g.save(); Object.assign(this.g.controls.mouse, { x: this.mouse.x, y: this.mouse.y, px: this.mouse.x, py: this.mouse.y, inside: true }); const was = this.box; this.box = false; if (then) then(); else if (was) this.ui.home.enter(); else if (this.news) { this.news = false; this.ui.helpers.say('unmade'); } }
  reset() { this.on = false; this.box = false; this.kept = {}; this.news = false; clearTimeout(this.soon); document.body.classList.remove('knotting'); $('#knot').hidden = true; }

  // ---- choosing one ------------------------------------------------------------------------------------------------------
  pick(id, quiet) { this.id = id; this.begin(KNOTS[id].def, (this.kept[id] ||= this.blank(KNOTS[id].def)), quiet); }
  // The hard ones take a second to make, so it says so first.
  spare(kind, lv, seed) {
    clearTimeout(this.tying); const p = $('#knot section'); if (lv < 3 || !this.run || !p) return this.tie(kind, lv, seed);
    this.last = [kind, lv]; p.innerHTML = '<h1>The box of tangles</h1><p class="soft">Tying a good one…</p>'; this.run = { ...this.run, done: true }; this.tying = setTimeout(() => { if (this.on && this.box) this.tie(kind, lv, seed); }, 60);
  }
  tie(kind, lv, seed = Math.floor(Math.random() * 1e6)) { let d = null; lv = Math.min(lv, kind === 'shade' ? 3 : 4); for (let i = 0; i < 6 && !d; i++) d = newKnot(kind, lv, seed + i); this.last = [kind, lv]; this.id = null; this.begin(d, this.blank(d)); }
  blank(d) { return { s: KINDS[d.f].start(d), past: [], n: 0, done: false }; }
  begin(d, run, quiet) { this.def = d; this.run = run; this.stuck = ''; this.view.show(this.box ? 'home' : this.g.world.s.isle, d, run.s, this.g.world.s.creature); this.view.stage.onBerry = () => this.g.sound('gulp'); this.view.stage.onStop = () => { if (this.run.done) this.won(); else this.g.sound('thud'); }; if (!quiet) { this.draw(); this.size(); } }
  get s() { return this.run.s; }

  // ---- playing it --------------------------------------------------------------------------------------------------------
  tap(u, right) { if (this.run.done || this.view.stage.busy) return; const m = this.view.tap(u.k, right); if (m !== null && m !== undefined) this.move(m); else this.g.sound('grab'); }
  move(m, quiet) {
    const K = KINDS[this.def.f], was = JSON.stringify(this.s), no = () => { if (quiet) return; this.g.sound('nope'); this.stuck = { glimmer: 'That one is fixed in place.', shade: 'Nothing can stand there.' }[this.def.f] || ''; this.status(); }; if (this.run.done || this.view.stage.busy) return; if (!K.can(this.def, this.s, m)) return no(); const out = K.play(this.def, this.s, m); if (!out) return no();
    this.run.past.push(was); if (this.run.past.length > 400) this.run.past.shift(); this.run.n++; this.stuck = ''; this.g.sound(NOISE[this.def.f]); this.run.done = K.done(this.def, this.s); if (this.run.done) this.credit(); this.view.sync(this.s, false, Array.isArray(out) ? out : null); if (this.run.done && !this.view.stage.busy) this.won(); else this.status();
  }
  undo() { if (this.run.done || this.view.stage.busy || !this.run.past.length) return; this.run.s = JSON.parse(this.run.past.pop()); this.run.n = Math.max(0, this.run.n - 1); this.stuck = ''; this.view.sync(this.s, this.def.f === 'slide'); this.g.sound('tick'); this.status(); }
  again() { const r = this.blank(this.def); if (this.id) this.kept[this.id] = r; this.begin(this.def, r); this.g.sound('whoosh'); }
  // The next thing to do, pointed at but not done for you.
  hint() { if (this.run.done || this.view.stage.busy) return; const a = KINDS[this.def.f].solve(this.def, this.s); if (!a?.length) { this.stuck = 'It can’t be finished from here. Undo a few moves, or start over.'; this.g.sound('nope'); return this.status(); } this.run.helped = true; this.view.stage.held = -1; this.view.hint(a[0]); this.g.sound('ding'); this.stuck = this.def.f === 'shade' ? (a[0][1] > 0 ? 'Put a block under the arrow.' : 'Take a block off under the arrow.') : this.def.f === 'mobile' ? (a[0][1] < 0 ? 'Put the marked stone back on the shelf.' : 'Hang the marked stone on the marked hook.') : this.def.f === 'slide' ? 'Go the way the arrow shows.' : this.def.f === 'stitch' ? 'The marked peg is next.' : this.def.f === 'bells' ? 'Ring the marked bell.' : 'Turn the marked one.'; this.status(); }
  won() { this.view.party(); this.g.sound('faithful'); this.draw(); }
  // It counts from the moment it's done, even if somebody leaves while the creature is still sliding.
  credit() {
    const g = this.g, w = g.world; if (this.id) { const r = undoKnot(w, this.id, this.run.n); this.fresh = r.fresh; if (r.opened) this.news = true; this.opened = r.opened; } else { w.s.tangle++; this.fresh = false; this.opened = false; } g.save();
  }
  act(k, v) {
    if (k === 'out') this.leave(); else if (k === 'pick') this.pick(v); else if (k === 'undo') this.undo(); else if (k === 'again') this.again(); else if (k === 'hint') this.hint(); else if (k === 'kind') this.spare(v, this.last[1]); else if (k === 'level') this.spare(this.last[0], +v); else if (k === 'more') this.spare(...this.last);
    else if (k === 'take') { this.view.stage.take = !this.view.stage.take; this.draw(); } else if (k === 'sail') this.leave(() => { this.news = false; this.ui.panels.chart(); });
  }
  key(e) {
    if (!this.on) return false; const dir = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3 }[e.code];
    if (e.code === 'Escape') { if (this.view.stage.held >= 0) this.view.stage.held = -1; else this.leave(); } else if (e.code === 'KeyZ' || e.code === 'Backspace') this.undo();
    else if (dir !== undefined && this.def.f === 'slide') { e.preventDefault(); this.move(dir); } else if (dir !== undefined && this.def.f === 'stitch') { e.preventDefault(); const at = this.s.p.at(-1); this.move(at + [1, this.def.w, -1, -this.def.w][dir]); } return true;
  }

  // ---- the panel -----------------------------------------------------------------------------------------------------------
  draw() {
    const s = this.g.world.s, me = s.creature.name, K = KINDS[this.def.f], el = $('#knot section'), rule = (((this.def.src?.length > 1 || this.def.k === 3 || (this.def.f === 'slide' && this.def.rows.join('').includes('~'))) && K.rule2) || K.rule).replace('{n}', me).replace('{n}', me), L = this.box ? [] : knotsOn(s.isle), all = Object.keys(s.knots).length, k = this.id && KNOTS[this.id];
    const top = this.box ? `<h1>The box of tangles</h1><p class="soft">Spare Knots, as many as you like. ${s.tangle ? `You’ve undone ${s.tangle}.` : ''}</p><div class="kinds">${Object.entries(KINDS).map(([id, q]) => `<button data-k="kind" data-v="${id}" aria-pressed="${id === this.def.f}">${q.name}</button>`).join('')}</div><div class="kinds">${LEVELS.slice(0, this.def.f === 'shade' ? 4 : 5).map((t, i) => `<button data-k="level" data-v="${i}" aria-pressed="${i === this.last[1]}">${t}</button>`).join('')}</div>`
      : `<h1>Under the old door</h1>${all ? '' : '<p class="soft">Somebody once tidied a whole island away, and tied it up in Knots so it would stay tidy. Undo one, and a piece of it comes back.</p>'}<div class="tabs">${L.map((id, i) => `<button data-k="pick" data-v="${id}" aria-pressed="${id === this.id}"><b>${ROMAN[i]}</b><span>${s.knots[id] ? 'Undone' : this.kept[id]?.n ? 'Started' : 'Tied up'}</span></button>`).join('')}</div>`;
    const end = this.run.done ? `<div class="undone"><h2>${this.fresh || this.box ? 'It’s come undone!' : 'Undone again!'}</h2><p>${this.run.n} move${this.run.n === 1 ? '' : 's'}${this.run.helped ? ', with a little help' : ''}.</p>${k && this.fresh ? `<p><b>You got:</b> ${giftName(k.gift)}.</p>` : ''}${k ? `<blockquote><p>${KNOT_NOTES[this.id]}</p><footer>A note, tied into the rope</footer></blockquote>` : ''}${this.opened ? `<p>Out at sea, something is coming up. There’s a new place on the sea chart, and it’s yours to shape.</p>` : ''}</div>` : '';
    const next = L.find((id) => !s.knots[id]), B = this.run.done ? `${this.opened ? '<button class="big go" data-k="sail">See the sea chart</button>' : this.box ? '<button class="big go" data-k="more">Another one</button>' : next ? `<button class="big go" data-k="pick" data-v="${next}">Next Knot</button>` : ''}<button data-k="again">Do it again</button>` : `<button data-k="hint">Hint</button><button data-k="undo">Undo <kbd>Z</kbd></button><button data-k="again">Start over</button>${this.def.f === 'shade' ? `<button data-k="take" aria-pressed="${!!this.view.stage.take}">Take off</button>` : ''}`;
    el.innerHTML = `${top}<div class="one"><h2>${k ? k.name : K.name}</h2><p>${esc(rule)}</p>${this.run.done ? '' : `<p class="soft">${HOW[this.def.f]}</p>`}</div>${end}<div class="row">${B}</div>${this.run.done ? '' : '<p class="status"></p>'}${this.box ? '' : `<p class="soft total">${all} of ${IDS.length} Knots undone, over ${Object.keys(ISLES).length} islands.</p>`}<button class="${this.run.done && !this.opened && !next && !this.box ? 'big go' : ''} out" data-k="out">${this.box ? 'Put it away' : 'Back outside'} <kbd>Esc</kbd></button>`;
    if (!this.run.done) this.status();
  }
  status() {
    const K = KINDS[this.def.f], d = this.def, s = this.s, p = $('#knot .status'); if (!p) return; let t = '';
    if (d.f === 'glimmer') t = `${K.trace(d, s).lit.size} of ${[...d.rows.join('')].filter((c) => c === '*').length} buds lit`; else if (d.f === 'runnel') { const n = K.flow(d, s).leaks.length; t = n ? `${n} leak${n === 1 ? '' : 's'}` : 'No leaks'; } else if (d.f === 'mobile') { const n = s.at.filter((v) => v < 0).length; t = n ? `${n} hook${n === 1 ? '' : 's'} empty` : 'All hung. Is every arm level?'; } else if (d.f === 'slide') { const all = K.marks(d, 'o').length, got = K.marks(d, 'o').filter((_, i) => s.got & (1 << i)).length; t = all ? `${got} of ${all} berr${all === 1 ? 'y' : 'ies'}` : ''; } else if (d.f === 'bells') t = `${s.s.filter((v) => v === d.k - 1).length} of ${s.s.length} glowing`; else if (d.f === 'shade') t = `${d.blocks - K.cast(d, s).used} block${d.blocks - K.cast(d, s).used === 1 ? '' : 's'} left`; else t = `${s.p.length} of ${K.pegs(d)} pegs`;
    p.innerHTML = `<b>${t}${t && this.run.n ? (/[?.]$/.test(t) ? ' ' : '. ') : ''}${this.run.n ? `${this.run.n} move${this.run.n === 1 ? '' : 's'}` : ''}</b>${this.stuck ? `<span>${this.stuck}</span>` : ''}`;
  }
  size() { const wide = innerWidth > 820, p = $('#knot section'), side = wide ? p.offsetWidth + 14 : 0, top = wide ? 0 : p.offsetHeight + 14, k = `${innerWidth}x${innerHeight}.${side}.${top}.${this.def.f}`; if (this.fit === k) return; this.fit = k; this.view.resize(innerWidth, innerHeight, side, top); }
  tick(dt) { this.size(); const V = this.view, u = this.inside && !this.run.done ? V.pick(this.mouse.x, this.mouse.y) : null; V.busy = !this.inside; V.plain = !this.g.renderer.shadowMap.autoUpdate; V.update(dt, this.mouse, u, this.g.world.s.god.align); this.g.renderer.render(V.scene, V.camera); }
}
