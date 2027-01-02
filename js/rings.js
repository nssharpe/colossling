// The rings in the creature's panel: the cut end of a log, with one ring for each, and what every one of them was for.
import { KINDS, KIND_IDS, RINGS, STAGE_NAMES, kindsOf, stagesOf, ringInfo, nextRing } from './sim/rings.js';

// Picked so that they can still be told apart by people who don't see red, green or blue.
export const RING_COLORS = { t: '#68ffb7', w: '#fb6749', b: '#5a8ad2', h: '#ffd50e', s: '#ccdfff' };
const SIZE = 148,
  MID = SIZE / 2,
  HEART = 4; // the middle of the log
// A log isn't round, and every ring leans the same way as the one inside it.
const lean = (a) => 1 + 0.035 * Math.sin(2 * a + 0.7) + 0.022 * Math.sin(3 * a + 2.1) + 0.008 * Math.sin(7 * a);
const edge = (r) => {
  let d = '';
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    d += `${i ? 'L' : 'M'}${(MID + Math.cos(a) * r * lean(a)).toFixed(1)} ${(MID + Math.sin(a) * r * lean(a)).toFixed(1)}`;
  }
  return d + 'Z';
};
// The first few are wide. The more there are, the closer they sit.
const wood = (n) => 66 * (0.42 + 0.58 * Math.sqrt(n / RINGS));
const out = (i, n) => HEART + ((wood(n) - HEART) * i) / Math.max(1, n); // where ring i starts

let drawn = {};
export function ringPicture(rings) {
  const r = kindsOf(rings),
    n = r.length;
  if (drawn.r === r) return drawn.svg;
  const line = Math.min(1.1, (wood(n) - HEART) / Math.max(1, n) / 4).toFixed(2);
  let svg = `<path d="${edge(wood(n) + 6)}" fill="#8a6244"/><path d="${edge(wood(n) + 2)}" fill="#2b2019"/>`;
  for (let i = n - 1; i >= 0; i--)
    svg += `<path d="${edge(out(i + 1, n))}" fill="${RING_COLORS[r[i]]}" stroke="#2b2019" stroke-width="${line}"/>`;
  svg += `<path d="${edge(HEART)}" fill="#2b2019"/><path class="pick" d="" fill="none"/>`;
  drawn = { r, svg };
  return svg;
}

const say = (o) => `<b><i style="background:${RING_COLORS[o.kind]}"></i>Ring ${o.n}: ${o.name}</b> ${o.text} ${o.when}`;

export class Rings {
  constructor() {
    this.at = 0;
  }
  page(s) {
    const c = s.creature;
    if (!c?.rings) return '';
    const r = kindsOf(c.rings),
      n = r.length,
      next = nextRing(s),
      st = stagesOf(c.rings);
    const kinds = KIND_IDS.map((k) => {
      const many = [...r].filter((x) => x === k).length,
        grown = STAGE_NAMES[k].slice(0, st[k]).map((x, i) => (i ? x[0].toLowerCase() + x.slice(1) : x));
      return many
        ? `<div><i style="background:${RING_COLORS[k]}"></i><b>${KINDS[k].name}</b><span>${many}</span><em>${grown.length ? grown.join(', ') : 'Nothing’s grown yet'}</em></div>`
        : '';
    }).join('');
    return `<section class="rings"><h3>Rings <em>${n} of ${RINGS}</em></h3><div class="ringtop"><svg id="ringlog" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-label="${n === 1 ? 'One ring' : `${n || 'No'} rings`}, like the end of a log">${ringPicture(r)}</svg><div>${
      n
        ? `<p id="ringsay" aria-live="polite">${say(ringInfo(c, n - 1))}</p><div class="ringgo"><button data-ring="-1">Older</button><button data-ring="1">Newer</button></div>`
        : '<p>No rings yet. It gets one for things you’ve never done before.</p>'
    }</div></div>${next ? `<p>${next.text}</p>` : '<p>That’s all of them. There isn’t a bigger log.</p>'}${kinds ? `<div class="ringkinds">${kinds}</div>` : ''}</section>`;
  }
  // After the page has been put up: pick the ring it was on, and listen for somebody pointing at another.
  wire(m, c) {
    const svg = m.querySelector('#ringlog'),
      r = kindsOf(c?.rings);
    if (!svg || !r) return;
    if (this.of !== r) this.at = r.length - 1;
    this.of = r;
    this.c = c;
    this.m = m;
    const point = (e) => {
      const b = svg.getBoundingClientRect(),
        x = ((e.clientX - b.left) / b.width) * SIZE - MID,
        y = ((e.clientY - b.top) / b.height) * SIZE - MID,
        d = Math.hypot(x, y) / lean(Math.atan2(y, x)),
        n = r.length,
        i = Math.floor(((d - HEART) / (wood(n) - HEART)) * n);
      if (d < wood(n) + 6) this.show(Math.max(0, Math.min(n - 1, i)));
    };
    svg.onpointermove = svg.onpointerdown = point;
    this.show(this.at, true);
  }
  step(by) {
    this.show(Math.max(0, Math.min(this.of.length - 1, this.at + by)));
  }
  show(i, always) {
    if (i === this.at && !always) return;
    this.at = i;
    const n = this.of.length,
      o = ringInfo(this.c, i),
      text = this.m.querySelector('#ringsay'),
      pick = this.m.querySelector('#ringlog .pick');
    if (!o || !text) return;
    const html = say(o);
    if (this.said !== html || always) text.innerHTML = this.said = html;
    pick.setAttribute('d', edge(out(i, n)) + edge(out(i + 1, n)));
    for (const b of this.m.querySelectorAll('[data-ring]')) {
      const end = b.dataset.ring === '1' ? i >= n - 1 : i <= 0;
      if (end) b.setAttribute('aria-disabled', 'true');
      else b.removeAttribute('aria-disabled');
    }
  }
}
