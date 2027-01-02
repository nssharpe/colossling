// The thumb piano in the Spire. Ten tongues, three bars, and whatever you make up is played all over the island afterwards.
import * as audio from './audio.js';
import { letter, pressing } from './util.js';
import { DEGREE, STEPS, TONGUES, gridOf, tuneOf } from './sim/small.js';

const $ = (s, r = document) => r.querySelector(s),
  PACE = 0.23,
  KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
// The tongues go from the middle outward on a real one, but here they go low to high, so the grid above makes sense.
export const THUMB_HTML = `<section id="thumb" class="panel" hidden><h2>Thumb piano</h2><p>Click the grid to put notes in, or pluck the tongues while it plays. The whole island will pick up your tune.</p>
<div class="grid" role="grid" aria-label="Your tune">${Array.from({ length: TONGUES }, (_, r) => `<div role="row">${Array.from({ length: STEPS }, (_, c) => `<button role="gridcell" tabindex="-1" data-n="${TONGUES - 1 - r}" data-t="${c}" aria-label="Note ${TONGUES - r}, step ${c + 1}"></button>`).join('')}</div>`).join('')}</div>
<div class="tongues">${Array.from({ length: TONGUES }, (_, i) => `<button data-n="${i}" style="height:${128 - i * 6}px"><kbd>${(i + 1) % 10}</kbd></button>`).join('')}</div>
<div class="row"><button class="big go" data-a="play">Play it</button><button data-a="any">Surprise me</button><button data-a="clear">Start again</button><button data-a="back" disabled>Undo</button><button data-a="done">Done</button></div></section>`;

export class Thumb {
  constructor(home) {
    this.home = home;
    this.on = false;
    this.grid = [];
    this.past = [];
  }
  hook() {
    const el = $('#thumb');
    el.onclick = (e) => {
      e.stopPropagation();
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a) this.act(a);
    };
    el.oncontextmenu = (e) => e.preventDefault();
    el.onpointerdown = (e) => {
      const b = e.target.closest('[data-n]');
      if (!b) return;
      e.preventDefault();
      e.target.releasePointerCapture?.(e.pointerId);
      const n = +b.dataset.n;
      if (b.dataset.t === undefined) return this.pluck(n);
      const t = +b.dataset.t;
      this.brush = this.grid[t] === n ? 'off' : 'on';
      this.mark();
      this.put(t, this.brush === 'on' ? n : null, n);
    };
    el.onpointermove = (e) => {
      if (!e.buttons || !this.brush) return;
      const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#thumb .grid [data-n]');
      if (!b) return;
      const n = +b.dataset.n,
        t = +b.dataset.t;
      if (this.brush === 'on' ? this.grid[t] !== n : this.grid[t] === n) this.put(t, this.brush === 'on' ? n : null, n);
    };
    addEventListener('pointerup', () => {
      this.brush = null;
    });
  }
  open() {
    const s = this.home.g.world.s;
    this.was = JSON.stringify(s.tune);
    this.grid = gridOf(s.tune || []);
    this.past = [];
    this.on = true;
    audio.mood.compose = true;
    $('#thumb').hidden = false;
    document.body.classList.add('thumbing');
    this.draw();
    if (this.grid.some((n) => n !== null)) this.play();
  }
  close() {
    if (!this.on) return;
    this.stop();
    this.on = false;
    audio.mood.compose = false;
    $('#thumb').hidden = true;
    document.body.classList.remove('thumbing');
    const s = this.home.g.world.s;
    s.tune = tuneOf(this.grid);
    if (JSON.stringify(s.tune) !== this.was && s.tune.length > 2) {
      this.news = true;
      audio.mood.premiere = true;
    }
  }
  act(a) {
    if (a === 'done') return this.close();
    if (a === 'play') return this.playing ? this.stop() : this.play();
    if (a === 'back') {
      const was = this.past.pop();
      if (was) this.grid = was;
    } else this.mark();
    if (a === 'clear') {
      this.grid.fill(null);
      this.stop();
    }
    if (a === 'any') {
      this.grid = this.dream();
      this.play();
    }
    this.keep();
    this.draw();
  }
  // A tune of its own: it mostly walks up and down by step, says things twice, and comes home at the end.
  dream() {
    const R = Math.random,
      g = Array(STEPS).fill(null),
      beat = [
        [0, 2, 3, 4, 6],
        [0, 1, 2, 4, 6],
        [0, 3, 4, 6, 7],
        [0, 2, 4, 5, 6],
      ][Math.floor(R() * 4)];
    let n = 2 + Math.floor(R() * 5);
    const one = beat.map(() => {
      const was = n;
      n = Math.max(0, Math.min(9, n + [-2, -1, -1, 1, 1, 2, 3][Math.floor(R() * 7)]));
      return was;
    });
    for (const t of [0, 8, 16])
      beat.forEach((b, i) => {
        g[t + b] = t === 8 && i > 2 ? Math.max(0, Math.min(9, one[i] + (R() < 0.5 ? 1 : -2))) : one[i];
      });
    g.fill(null, 20);
    g[20] = R() < 0.5 ? 2 : 7;
    return g;
  }
  sound(n, v = 1, when = 0) {
    audio.pluck(DEGREE[n], { i: 'thumb', d: 1.2, v: v * 1.5, when });
  }
  pluck(n) {
    this.home.g.wake();
    this.sound(n);
    this.lit(n);
    if (this.playing) {
      this.mark();
      this.grid[this.at] = n;
      this.keep();
      this.draw();
    }
  }
  put(t, n, ring) {
    this.grid[t] = n;
    this.keep();
    this.home.g.wake();
    if (n !== null) {
      this.sound(ring);
      this.lit(ring);
    }
    this.draw();
  }
  // So that one wrong click doesn't cost you a good tune.
  mark() {
    this.past.push([...this.grid]);
    if (this.past.length > 60) this.past.shift();
  }
  // Written down at once, so closing the page doesn't lose it.
  keep() {
    this.home.g.world.s.tune = tuneOf(this.grid);
  }
  lit(n) {
    const b = $(`#thumb .tongues [data-n="${n}"]`);
    b.classList.remove('hit');
    void b.offsetWidth;
    b.classList.add('hit');
  }
  play() {
    this.home.g.wake();
    this.playing = true;
    this.at = -1;
    this.next = audio.clock() + 0.12;
    this.draw();
  }
  stop() {
    this.playing = false;
    this.at = -1;
    this.draw();
  }
  tick() {
    if (!this.on || !this.playing) return;
    const now = audio.clock();
    if (!now) return;
    if (now > this.next + 0.5) this.next = now;
    while (this.next <= now + 0.02) {
      this.at = (this.at + 1) % STEPS;
      const n = this.grid[this.at];
      if (n !== null) {
        this.sound(n, 1, this.next);
        this.lit(n);
      }
      this.next += PACE;
      this.draw();
    }
  }
  key(e) {
    if (!this.on) return false;
    if (pressing(e)) return true;
    if (e.code === 'Escape' || letter(e) === 'h') this.close();
    else if (KEYS.includes(e.code) && !e.repeat) this.pluck(KEYS.indexOf(e.code));
    else if (e.code === 'Space') {
      e.preventDefault();
      this.act('play');
    }
    return true;
  }
  draw() {
    for (const b of document.querySelectorAll('#thumb .grid button')) {
      const on = this.grid[+b.dataset.t] === +b.dataset.n,
        at = this.playing && this.at === +b.dataset.t;
      b.className = `${on ? 'on' : ''}${at ? ' at' : ''}`;
    }
    $('#thumb [data-a="play"]').textContent = this.playing ? 'Stop' : 'Play it';
    $('#thumb [data-a="back"]').disabled = !this.past.length;
  }
}
