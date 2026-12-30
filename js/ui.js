// Panels, labels and menus. All text sits on solid panels, because the sky and land behind change color.
import { MIRACLES, belief, FAITH } from './sim/world.js';
import { ACTIONS, SPECIES, opinion, alignWord } from './sim/brain.js';
import { feedbackTarget, creatureThought } from './sim/creature.js';
import { folkThought } from './sim/village.js';
import { LESSONS, WISHES, epilogue } from './sim/wishes.js';
import { SHAPES } from './shapes.js';
import { loadAll, sync, clearSlot } from './store.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const glyph = (shape, size = 34) => `<svg viewBox="-6 -6 112 112" width="${size}" height="${size}" aria-hidden="true"><polyline points="${SHAPES[shape].map(([x, y]) => `${(x * 100).toFixed(1)},${(y * 100).toFixed(1)}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const eggArt = (sp) => { const [a, b] = { brambuck: ['#c98a4b', '#fff0d0'], puddlefin: ['#4fa8a8', '#f6a9b5'], owlmoth: ['#8f80c4', '#f4cd74'] }[sp]; return `<svg viewBox="0 0 100 124" width="84" height="104" aria-hidden="true"><path d="M50 4C76 4 94 48 94 76c0 27-19 44-44 44S6 103 6 76C6 48 24 4 50 4z" fill="${a}"/><g fill="${b}"><ellipse cx="34" cy="46" rx="11" ry="14"/><ellipse cx="66" cy="66" rx="14" ry="11"/><ellipse cx="33" cy="88" rx="13" ry="10"/><ellipse cx="62" cy="28" rx="7" ry="8"/><ellipse cx="70" cy="98" rx="8" ry="6"/></g><path d="M28 22c-8 10-13 24-15 36" stroke="#fff" stroke-opacity=".55" stroke-width="6" stroke-linecap="round" fill="none"/></svg>`; };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export class UI {
  constructor(game) {
    this.g = game; this.root = $('#ui'); this.lastHud = 0; this.toasts = [];
    this.root.innerHTML = `
<div id="hud" hidden>
  <section id="goal" class="panel" aria-live="polite"><h2></h2><p></p><p id="main" hidden></p><div class="row"><button class="link" id="showme">Show me</button><button class="link" id="other" hidden></button></div></section>
  <div id="villages"></div>
  <section id="beast" class="panel" hidden>
    <header><h2></h2><button class="link" id="mindbtn" title="What it has learned (M)">Mind</button></header>
    <p id="thought"></p>
    <div id="alignment"><div class="scale" role="img"><i></i></div><div class="ends"><span>Wicked</span><b></b><span>Kind</span></div></div>
    <div class="needs"><label>Fed<span class="bar"><i id="nh"></i></span></label><label>Energy<span class="bar"><i id="ne"></i></span></label></div>
    <div id="judge" hidden><p></p><div class="row"><button id="good">Good! <kbd>G</kbd></button><button id="bad">Bad! <kbd>B</kbd></button></div></div>
    <div class="row"><button class="quiet" id="callbtn">Call <kbd>C</kbd></button><button class="quiet" id="findbtn">Follow <kbd>V</kbd></button></div>
  </section>
  <section id="mind" class="panel" hidden></section>
  <div id="bottom"><div id="toasts" aria-live="polite"></div>
    <section id="miracles" class="panel"><button id="castbtn" title="Draw a miracle (Space)">Draw<kbd>Space</kbd></button><div id="slots"></div><div id="wonder" title="Wonder powers miracles. More believers, more Wonder."><span>Wonder</span><span class="bar"><i></i></span><b></b></div></section></div>
  <button id="menubtn" class="panel" title="Menu (Esc)" aria-label="Menu">Menu</button>
  <div id="label" class="panel" hidden></div>
  <canvas id="trail"></canvas><div id="drawhint" class="panel" hidden></div>
</div>
<div id="screen" hidden></div>`;
    $('#showme').onclick = () => { const p = this.goalSpot(); if (p) game.controls.flyTo(p.x, p.z, 30); };
    $('#other').onclick = () => { this.pick = (this.pick || 0) + 1; this.hud(true); };
    $('#mindbtn').onclick = () => this.toggleMind(); $('#menubtn').onclick = () => this.toggleMenu(); $('#castbtn').onclick = () => game.controls.setCasting(!game.controls.casting);
    $('#good').onclick = () => game.controls.judge(1); $('#bad').onclick = () => game.controls.judge(-1);
    $('#findbtn').onclick = () => { game.controls.follow = !game.controls.follow; };
    $('#callbtn').onclick = () => { const c = game.controls.cam.focus; game.controls.ground = { x: c.x, y: c.y, z: c.z }; game.controls.call(); };
    $('#slots').innerHTML = Object.entries(MIRACLES).map(([k, m], i) => `<button data-m="${k}" title="${m.name}: ${m.text}. Costs ${m.cost} Wonder.">${glyph(m.shape)}<span>${m.name}</span><kbd>${i + 1}</kbd></button>`).join('');
    $('#slots').onclick = (e) => { const b = e.target.closest('button'); if (b) game.pickMiracle(b.dataset.m); };
    this.root.addEventListener('click', (e) => { if (e.target.closest('button')) { game.wake(); game.sound('tick'); if (game.playing && !game.paused) e.target.closest('button').blur(); } });
  }

  // ---- menus -------------------------------------------------------------------------------------
  show(html) { const s = $('#screen'); s.innerHTML = html; s.hidden = false; return s; }
  hide() { $('#screen').hidden = true; $('#screen').innerHTML = ''; }
  title(problem = '') {
    document.body.classList.remove('finale'); $('#hud').hidden = true; const d = sync();
    const s = this.show(`<div class="card title"><h1>Colossling</h1><p class="lead">You are the hand over a small green island. Raise something enormous.</p>${problem ? `<p class="problem">${problem}</p>` : ''}
<div class="slots">${d.slots.map((x, i) => x ? `<div class="slot"><button class="big" data-load="${i}">${x.state?.creature ? `<img class="face" data-face="${i}" alt="">` : `<span class="face">${eggArt(x.species)}</span>`}<strong>${esc(x.name)}</strong><span>${SPECIES[x.species].name}, ${alignWord(x.align).toLowerCase()} · ${x.mins} min</span></button><button class="link" data-clear="${i}">Start over</button></div>` : `<div class="slot"><button class="big new" data-new="${i}"><strong>New island</strong><span>Slot ${i + 1}</span></button></div>`).join('')}</div>
<div class="row"><button class="link" id="snd"></button><button class="link" id="full">Full screen</button></div></div>`);
    $('#full', s).onclick = () => this.g.fullScreen();
    // Draw each creature's picture a moment later, so the menu itself appears at once.
    const faces = [...s.querySelectorAll('[data-face]')], next = () => { const f = faces.shift(); if (!f || !f.isConnected) return; const c = d.slots[+f.dataset.face]?.state.creature; if (c) f.src = this.g.picture(c, { px: 120, close: true, room: c.size }); setTimeout(next, 30); }; setTimeout(next, 60);
    const snd = $('#snd', s), label = () => { snd.textContent = d.settings.sound ? 'Sound is on' : 'Sound is off'; }; label(); snd.onclick = () => { this.g.setSound(!d.settings.sound); label(); };
    s.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.load) this.g.load(+b.dataset.load); else if (b.dataset.new) this.pickEgg(+b.dataset.new); else if (b.dataset.clear) this.confirmClear(+b.dataset.clear); };
  }
  confirmClear(i) {
    const x = loadAll().slots[i], s = this.show(`<div class="card"><h1>Start over?</h1><p class="lead">${esc(x.name)} and this island will be gone for good.</p><div class="row"><button class="big" data-a="no">Keep ${esc(x.name)}</button><button class="big danger" data-a="yes">Start over</button></div></div>`);
    s.onclick = (e) => { const a = e.target.closest('button')?.dataset.a; if (a === 'yes') { clearSlot(i); this.pickEgg(i); } else if (a === 'no') this.title(); };
  }
  pickEgg(i) {
    let sp = 'brambuck';
    const s = this.show(`<div class="card wide"><h1>Choose an egg</h1><div class="eggs" role="radiogroup">${Object.entries(SPECIES).map(([k, v]) => `<button role="radio" class="egg" data-s="${k}">${eggArt(k)}<strong>${v.name}</strong><span>${v.blurb}</span></button>`).join('')}</div>
<label class="name">Give it a name, or skip this<input maxlength="16" autocomplete="off" spellcheck="false" placeholder="Brambuck"></label><div class="row"><button class="link" data-a="back">Back</button><button class="big go" data-a="go">Begin</button></div></div>`);
    const mark = () => { s.querySelectorAll('.egg').forEach((b) => b.setAttribute('aria-checked', b.dataset.s === sp)); $('input', s).placeholder = SPECIES[sp].name; }; mark();
    s.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s) { sp = b.dataset.s; mark(); } else if (b.dataset.a === 'back') this.title(); else if (b.dataset.a === 'go') this.g.start(i, sp, $('input', s).value.trim()); };
    s.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('input')) this.g.start(i, sp, e.target.value.trim()); };
  }
  loading(text = 'Raising the island…') { this.show(`<div class="card"><p class="lead">${text}</p></div>`); }
  toggleMenu() {
    if (!this.g.playing) return;
    if (this.g.paused) { this.g.paused = false; this.hide(); return; }
    this.g.controls.cancel(); this.g.paused = true; const d = loadAll();
    const s = this.show(`<div class="card wide"><h1>Paused</h1><div class="help">
<p><kbd>Drag</kbd> or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the view</p><p><kbd>Right-drag</kbd> or <kbd>Q</kbd> <kbd>E</kbd> turn</p><p><kbd>Scroll</kbd> or <kbd>+</kbd> <kbd>-</kbd> zoom</p><p><kbd>Click and hold</kbd> pick things up. Let go to drop, or fling to throw</p><p><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> while holding, or lean on the edge of the screen, to carry things far</p>
<p><kbd>Space</kbd> then hold the button and draw a miracle</p><p><kbd>1</kbd> to <kbd>6</kbd> pick a miracle without drawing</p><p><kbd>C</kbd> call your creature to the hand</p><p><kbd>V</kbd> follow your creature</p>
<p><kbd>G</kbd> <kbd>B</kbd> say good or bad</p><p><kbd>M</kbd> see what it has learned</p></div><div class="row"><button class="link" data-a="snd">${d.settings.sound ? 'Sound is on' : 'Sound is off'}</button><button class="link" data-a="mus">${d.settings.music ? 'Music is on' : 'Music is off'}</button><button class="link" data-a="full">Full screen</button><button class="big" data-a="quit">Save and quit</button><button class="big go" data-a="back">Keep playing</button></div></div>`);
    s.onclick = (e) => { const b = e.target.closest('button'), a = b?.dataset.a; if (a === 'back') this.toggleMenu(); else if (a === 'quit') this.g.quit(); else if (a === 'snd') { this.g.setSound(!d.settings.sound); b.textContent = d.settings.sound ? 'Sound is on' : 'Sound is off'; } else if (a === 'mus') { this.g.setMusic(!d.settings.music); b.textContent = d.settings.music ? 'Music is on' : 'Music is off'; } else if (a === 'full') this.g.fullScreen(); };
  }
  ending(w) {
    this.g.controls.cancel(); this.g.controls.setCasting(false); $('#mind').hidden = true; document.body.classList.remove('finale'); w.s.won.seen = true;
    const c = w.s.creature, room = Math.max(1, c.size), pic = (o) => this.g.picture(o, { px: 200, room }), then = pic({ species: c.species, align: 0, size: 1 }), now = pic(c);
    this.g.paused = true; const st = w.s.stats, s = this.show(`<div class="card wide"><h1>The island is yours</h1><div class="then"><figure><img src="${then}" alt=""><figcaption>The day it hatched</figcaption></figure><figure><img src="${now}" alt=""><figcaption>${esc(c.name)} now</figcaption></figure><div>${epilogue(w).map((p) => `<p>${esc(p)}</p>`).join('')}</div></div>
<div class="tally"><div><b>${alignWord(w.s.god.align)}</b><span>you</span></div><div><b>${alignWord(w.s.creature.align)}</b><span>${esc(w.s.creature.name)}</span></div><div><b>${st.born}</b><span>born</span></div><div><b>${st.thrown}</b><span>${st.thrown === 1 ? 'person' : 'people'} thrown</span></div><div><b>${st.eaten}</b><span>${st.eaten === 1 ? 'person' : 'people'} eaten</span></div></div><button class="big go">Keep playing</button></div>`);
    $('.go', s).onclick = () => { this.hide(); this.g.paused = false; this.g.controls.follow = false; this.g.controls.easeBack(); };
  }

  // ---- in play -----------------------------------------------------------------------------------
  enter() { document.body.classList.remove('finale'); this.hide(); $('#hud').hidden = false; $('#toasts').innerHTML = ''; $('#mind').hidden = true; this.setCasting(false); this.hud(true); }
  toast(text, tone = 'plain', html = false) {
    const box = $('#toasts'), t = document.createElement('div'); t.className = `toast ${tone}`; if (html) t.innerHTML = text; else t.textContent = text;
    if ([...box.children].some((c) => c.textContent === t.textContent)) return;
    box.append(t); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 3200 + t.textContent.length * 38);
  }
  unsay(text) { for (const t of [...$('#toasts').children]) if (t.textContent === text) t.remove(); }
  setCasting(on) {
    const h = $('#drawhint'); document.body.classList.toggle('casting', on); h.hidden = !on; $('#castbtn').setAttribute('aria-pressed', on);
    if (on) { const k = this.g.world.s.god.skills; h.innerHTML = `<b>Hold the mouse button and draw a shape</b><div>${Object.entries(MIRACLES).filter(([m]) => k[m]).map(([, m]) => `<span>${glyph(m.shape, 42)}${m.name}</span>`).join('')}</div>`; }
    if (on) $('#mind').hidden = true;
    this.drawTrail([]);
  }
  drawTrail(pts) {
    const c = $('#trail'); if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; } const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); if (pts.length < 2) return;
    x.lineCap = x.lineJoin = 'round'; for (const [w, s] of [[18, 'rgba(255,210,100,.35)'], [7, '#fff6d8']]) { x.lineWidth = w; x.strokeStyle = s; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.stroke(); }
  }

  goalNow() {
    const w = this.g.world, q = w.s.wishes;
    if (!w.s.won && q.lesson < LESSONS.length) { const l = LESSONS[q.lesson]; return { title: `First steps, ${q.lesson + 1} of ${LESSONS.length}`, text: typeof l.text === 'function' ? l.text(w) : l.text, at: l.at && l.at(w) }; }
    const left = w.s.villages.filter((v) => !v.faithful), ids = Object.keys(q.open), id = ids[(this.pick || 0) % (ids.length || 1)];
    if (id) { const o = WISHES[id]; return { title: o.title, text: typeof o.text === 'function' ? o.text(w, q.open[id]) : o.text, at: o.at(w, q.open[id]), more: ids.length - 1, main: left[0] && `Main goal: win over ${left[0].name}, ${Math.round(belief(left[0]))}/${FAITH}` }; }
    if (left.length) return { title: `Win over ${left[0].name}`, text: `Call your creature there so your power reaches, then amaze people. Kindness works. So does terror. Repeats impress them less.`, at: left[0] };
    return { title: 'All three villages believe', text: 'The island is yours. What will you do with it?' };
  }
  goalSpot() { const a = this.goalNow().at; return a ? { x: a.x, z: a.z } : null; }

  hud(force) {
    const now = performance.now(); if (!force && now - this.lastHud < 150) return; this.lastHud = now;
    const w = this.g.world, s = w.s, goal = this.goalNow();
    this.put('#goal h2', goal.title); this.put('#goal p', goal.text); $('#showme').hidden = !goal.at; $('#main').hidden = !goal.main; if (goal.main) this.put('#main', goal.main); $('#other').hidden = !goal.more; if (goal.more) this.put('#other', goal.more === 1 ? 'See the other wish' : `See ${goal.more} other wishes`);
    const html = s.villages.map((v) => { const b = belief(v), want = { food: 'wants food', wood: 'wants wood', rain: 'wants rain', wonder: 'wants a miracle' }[v.want]; return `<div class="village panel ${v.faithful ? 'ours' : ''}"><b>${v.name}</b><span class="bar two" title="Love ${Math.round(v.love)}, fear ${Math.round(v.fear)}"><i class="love" style="width:${v.love}%"></i><i class="fear" style="width:${v.fear}%"></i>${v.faithful ? '' : `<u style="left:${FAITH}%"></u>`}</span><span class="small">${!v.pop ? 'Empty. A boat is on its way' : v.faithful ? `Believes · ${v.pop} ${v.pop === 1 ? 'person' : 'people'}` : `Belief ${Math.round(b)} of ${FAITH}`}${want && v.pop ? ` · ${want}` : ''}</span></div>`; }).join('');
    if (html !== this.vh) { this.vh = html; $('#villages').innerHTML = html; }
    const c = s.creature; $('#beast').hidden = !c;
    if (c) {
      this.put('#beast h2', c.name); this.put('#thought', `${cap(creatureThought(c).replace(/^is /, ''))}${c.plan?.why && !c.order ? ` (${c.plan.why})` : ''}`);
      $('#alignment i').style.left = `${50 + c.align * 47}%`; this.put('#alignment b', alignWord(c.align)); for (const [id, v] of [['#nh', 1 - c.hunger], ['#ne', c.energy]]) { $(id).style.width = `${v * 100}%`; $(id).classList.toggle('low', v < 0.25); }
      // Usually both buttons are about the same deed. When B would stop the next one instead, say so.
      const f = feedbackTarget(w), n = feedbackTarget(w, -1), soon = n?.soon; $('#judge').hidden = !f && !n; $('#good').hidden = !f;
      if (f || n) this.put('#judge p', [f && `${f.now ? 'Right now' : 'Just now'}: ${ACTIONS[f.id].say}`, soon && `Next: ${ACTIONS[n.id].say}. B stops it`].filter(Boolean).join('. '));
      $('#findbtn').setAttribute('aria-pressed', !!this.g.controls.follow); if (!$('#mind').hidden) this.mind();
    }
    $('#wonder i').style.width = `${(s.god.wonder / (s.god.max || 100)) * 100}%`; this.put('#wonder b', Math.floor(s.god.wonder));
    for (const b of $('#slots').children) { const m = b.dataset.m, have = !!s.god.skills[m]; b.classList.toggle('unknown', !have); b.classList.toggle('poor', have && s.god.wonder < MIRACLES[m].cost); b.setAttribute('aria-pressed', w.hand.charge === m); }
  }
  put(sel, text) { const e = $(sel); text = String(text); if (e.textContent !== text) e.textContent = text; }

  label(hit, x, y) {
    const l = $('#label'); let t = '';
    if (hit && !this.g.world.hand.hold && !this.g.controls.casting) {
      const e = hit.e, w = this.g.world;
      if (hit.type === 'folk') t = `<b>${esc(e.name)}</b> ${esc(folkThought(w, e))}`;
      else if (hit.type === 'store') { const v = w.s.villages.find((o) => o.id === e.vid); t = `<b>${v.name} storehouse</b> ${Math.floor(v.food)} food, ${Math.floor(v.wood)} wood`; }
      else if (hit.type === 'house') t = e.burn > 0 ? '<b>On fire!</b> Make it rain' : e.progress < 1 ? `<b>New home</b> ${Math.round(e.progress * 100)}% built` : e.hp < 0.6 ? '<b>Damaged home</b> Mend would fix it' : '';
      else if (hit.type === 'glyph') t = e.found ? `<b>${MIRACLES[e.m].name}</b> You know this one` : '<b>A carved stone</b> Click to learn its miracle';
      else if (hit.type === 'egg') t = '<b>Rub it gently</b>';
      else if (hit.type === 'thing') t = { boulder: '<b>Huge boulder</b> Too heavy for you', woollop: '<b>Woollop</b> Hum.', food: `<b>Food</b> ${Math.floor(e.amount)}`, poop: '<b>Well.</b> Good for crops, at least' }[e.kind] || '';
    }
    l.hidden = !t; if (t) { if (this.lt !== t) { this.lt = t; l.innerHTML = t; } l.style.transform = `translate(${Math.min(innerWidth - 250, x + 26)}px, ${Math.max(8, y - 54)}px)`; }
  }

  closeMind() { const m = $('#mind'), was = !m.hidden; m.hidden = true; return was; }
  toggleMind() { const m = $('#mind'); if (!this.g.world?.s.creature) return; m.hidden = !m.hidden; if (!m.hidden) this.mind(); }
  mind() {
    const c = this.g.world.s.creature, rows = Object.keys(ACTIONS).filter((id) => !ACTIONS[id].quiet).map((id) => [id, opinion(c.mind, id)]).filter(([, o]) => Math.abs(o) > 0.06).sort((a, b) => b[1] - a[1]);
    const word = (o) => o > 0.7 ? 'loves it' : o > 0.3 ? 'likes it' : o > 0 ? 'open to it' : o > -0.3 ? 'not sure' : o > -0.7 ? 'avoids it' : 'never';
    const skills = Object.entries(MIRACLES).map(([k, m]) => { const v = c.mind.skills[k] || 0; return `<span class="${v >= 1 ? 'known' : ''}">${glyph(m.shape, 26)}${m.name}<em>${v >= 1 ? 'knows it' : v > 0 ? `${Math.round(v * 100)}% learned` : 'not yet'}</em></span>`; }).join('');
    const html = `<header><h2>What ${esc(c.name)} has learned</h2><button class="link" id="mindx">Close</button></header>${rows.length ? `<ul>${rows.map(([id, o]) => `<li><span>${cap(ACTIONS[id].say)}</span><span class="op"><i style="${o > 0 ? `left:50%;width:${o * 50}%` : `right:50%;width:${-o * 50}%`}" class="${o > 0 ? 'yes' : 'no'}"></i></span><em>${word(o)}</em></li>`).join('')}</ul>` : '<p>Nothing yet. Praise or scold it right after it does something, or let it watch you.</p>'}<h3>Miracles it has picked up by watching</h3><div class="skills">${skills}</div>`;
    if (html !== this.mh) { this.mh = html; $('#mind').innerHTML = html; $('#mindx').onclick = () => { $('#mind').hidden = true; }; }
  }
}
export { esc, glyph };
