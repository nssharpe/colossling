// The bigger panels: sea chart, village building, challenges, the giant's gauge, and the creature's
// wardrobe, knacks and journal. The everyday ones are in ui.js.
import { tally, extras } from './sim/tally.js';
import { BEADS, beadCount } from './sim/small.js';
import { ownOpen, WILD_IDS } from './sim/unmade.js';
import { KNOTS } from './sim/knots.js';
import { MIRACLES } from './sim/world.js';
import { wayTo } from './ways.js';
import { ISLES } from './sim/isles.js';
import { TITANS, awake } from './sim/titans.js';
import { PERILS } from './sim/perils.js';
import { TRIALS, marks, startTrial, endTrial, trialClock } from './sim/trials.js';
import { TOWN, whyNot, build } from './sim/town.js';
import { KNACKS, FINERY, LORE, chooseKnack, wear, shellPrize, ageName } from './sim/growth.js';
import { progress, finished, canSail } from './sim/voyage.js';
import { talesTold, talesIn, wishInfo } from './sim/wishes.js';
import { RIVALS, rivalHere } from './sim/rivals.js';
import { belief, needed } from './sim/world.js';
import { PAINTS, TINTS, paints, lookOf } from './sim/play.js';
import { PRIZES, ravelOpen } from './sim/ravel.js';

const OWN_LOOK = { land: ['#f6e6bd', '#ead09a'] }; // how the Unmade Isle is drawn on the chart
const SECRET = {
  rivals: 'You’ll know when you meet one. Sail somewhere new.',
  knots: 'There’s an old stone door on every island. What’s behind them?',
  wild: 'You can do this now. Undo one Knot, and something big comes up out of the sea. Knots are behind the old stone doors.',
};
const TINT_NAMES = ['Red', 'Yellow', 'Cream', 'Teal', 'Blue', 'Violet', 'Ink', 'Pink'];
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const DEEP = Object.values(PRIZES)
  .map((P) => P.paint)
  .filter(Boolean);
const MEDALS = ['Bronze', 'Silver', 'Gold'];
const TROUBLE = {
  eruption: 'hot cinders from the mountain',
  blizzard: 'blizzards',
  tide: 'a very high tide',
  sandstorm: 'sandstorms',
  murks: 'murks, who steal food in the dark',
  silence: 'silences, which are worse than they sound',
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const score = (T, n) => (T.timed ? `${(Number(n) || 0).toFixed(1)} s` : `${Number(n) || 0}`);
// Where each island sits on the chart, as percentages.
const SPOTS = {
  home: [17, 62],
  ember: [37, 27],
  snow: [41, 78],
  tide: [61, 52],
  sand: [66, 17],
  gloam: [74, 82],
  crown: [88, 47],
  own: [15, 20],
};
const ROADS = [
  ['home', 'own'],
  ['home', 'ember'],
  ['home', 'snow'],
  ['ember', 'sand'],
  ['snow', 'tide'],
  ['ember', 'tide'],
  ['tide', 'gloam'],
  ['sand', 'crown'],
  ['gloam', 'crown'],
];
export const BLOBS = {
  own: 'M10 40C12 28 26 30 34 22S58 16 68 28 70 48 56 52 20 58 10 40z',
  home: 'M8 34C4 18 20 6 38 8s34 6 36 24-14 30-34 30S12 50 8 34z',
  ember: 'M10 44 28 20 40 8 52 22 74 42 60 60 26 62z',
  snow: 'M6 36C10 16 26 14 34 8s34 8 40 24-12 30-34 30S2 52 6 36z',
  tide: 'M40 6a30 28 0 1 1-.1 0M40 22a13 12 0 1 0 .1 0',
  sand: 'M4 42C14 20 26 30 36 16S66 12 76 38 50 62 34 58 0 58 4 42z',
  gloam: 'M12 26C16 6 32 14 42 8s36 14 32 32-18 14-28 22S8 46 12 26z',
  crown: 'M14 40 20 16 32 28 40 6 48 28 62 16 68 40 58 60 24 60z',
};

// What would stop this weather: the miracles you know, or else the ones to go and look for.
export function stopWith(P, skills) {
  const known = P.stops.filter((m) => skills[m]),
    or = (l) =>
      l
        .map((m) => MIRACLES[m].name)
        .join(', ')
        .replace(/, ([^,]*)$/, ' or $1');
  return known.length
    ? `${or(known)}${P.over ? ` ${P.over}` : ''} would stop it.`
    : `${or(P.stops)} would stop it, but you haven’t learned ${['that', 'either one'][P.stops.length - 1] || 'any of those'} yet. It will pass.`;
}

// What a knack does besides what its own line says.
const ALSO = {
  wrestler: 'It hits harder in tussles, too.',
  thickhide: 'Tussles hurt it less, too.',
  cleverclogs: 'In a tussle, it makes better calls of its own.',
  longlegs: 'That goes for when you’re riding it, too.',
};
export const knackText = (k) => `${KNACKS[k].text}${ALSO[k] ? ` ${ALSO[k]}` : ''}`;

export class Panels {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
    this.tab = 'learned';
  }
  get w() {
    return this.g.world;
  }

  // A card over the game. The clock stops while it's up.
  card(html, { wide = false, cls = '' } = {}) {
    const g = this.g;
    g.controls.cancel();
    g.controls.setCasting(false);
    g.paused = true;
    const s = this.ui.show(`<div class="card ${wide ? 'wide' : ''} ${cls}">${html}</div>`, () => this.close());
    this.open = true;
    this.charting = false;
    s.onclick = (e) => {
      if (e.target.closest('[data-a="close"]')) this.close();
    };
    return s;
  }
  close() {
    if (!this.open) return false;
    const chart = this.charting;
    this.open = this.charting = false;
    this.ui.hide();
    this.g.paused = false;
    if (chart) this.ui.home.again();
    return true;
  }

  // ---- the sea chart ---------------------------------------------------------------------------
  get chartReady() {
    const s = this.w.s;
    return finished(s) > 0 || Object.keys(s.atlas).length > 0 || ownOpen(s);
  }
  // Somewhere to go that nobody has been yet.
  get unsailed() {
    const s = this.w.s;
    return !Object.keys(s.atlas).some((id) => id !== 'own') && Object.keys(ISLES).some((id) => canSail(s, id));
  }
  // `mark` is an island to point out, if somebody asked where something is.
  chart(mark) {
    if (!this.g.playing || this.g.sailing) return;
    if (this.w.s.trial) return this.ui.toast('Finish the challenge first, or give up on it.', 'plain', 'reply');
    if (this.open) return void this.close();
    if (this.g.paused) return;
    if (!this.chartReady)
      return this.ui.toast(
        'Win over all three villages here, and the sea chart will have more on it.',
        'plain',
        'reply',
      );
    const s = this.w.s,
      done = tally(s),
      n = finished(s),
      all = [
        ...Object.entries(ISLES),
        ...(ownOpen(s) ? [['own', { ...ISLES.own, name: s.own?.name || ISLES.own.name, look: OWN_LOOK }]] : []),
      ];
    let pick = mark && all.some(([id]) => id === mark) ? mark : s.isle;
    const el = this.card(
      `<header class="bar-head"><h1>Sea chart</h1><span class="row"><button data-a="sofar">${done.pct}% done. See what’s left</button><button data-a="close">Close</button></span></header>
<div class="chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${ROADS.filter(
        ([, b]) => b !== 'own' || ownOpen(s),
      )
        .map(([a, b]) => {
          const [x, y] = SPOTS[a],
            [u, v] = SPOTS[b],
            open = b === 'own' || (progress(s, a).done && (progress(s, b).visited || canSail(s, b)));
          return `<path d="M${x} ${y}Q${(x + u) / 2 + (v - y) / 6} ${(y + v) / 2 - (u - x) / 6} ${u} ${v}" class="${open ? 'open' : ''}"/>`;
        })
        .join('')}</svg>
${all
  .map(([id, I]) => {
    const p = progress(s, id),
      can = canSail(s, id),
      here = id === s.isle,
      known = here || can || p.visited;
    return `<button class="isle ${here ? 'here' : ''} ${p.done ? 'done' : ''} ${known ? '' : 'far'}" data-i="${id}" style="left:${SPOTS[id][0]}%;top:${SPOTS[id][1]}%"><svg viewBox="0 0 80 70" width="74" height="65" aria-hidden="true"><path d="${BLOBS[id]}" fill="${known ? I.look.land[1] : '#3d6670'}" fill-rule="evenodd" stroke="${known ? I.look.land[0] : '#54808a'}" stroke-width="5"/></svg><b>${known ? I.name : '?'}</b></button>`;
  })
  .join(
    '',
  )}${ownOpen(s) || !n ? '' : `<button class="isle tied" data-i="tied" style="left:${SPOTS.own[0]}%;top:${SPOTS.own[1]}%"><svg viewBox="0 0 80 70" width="74" height="65" aria-hidden="true"><path d="${BLOBS.own}" fill="none" stroke="#a9cdd2" stroke-width="2.5" stroke-dasharray="1 6" stroke-linecap="round"/></svg><b>Something is down here. It’s tied.</b></button>`}</div><div id="isleinfo"></div>`,
      { wide: true, cls: 'sea' },
    );
    this.charting = true;
    this.ui.post.onChart(el);
    const info = () => {
      el.querySelectorAll('.isle').forEach((b) => b.setAttribute('aria-pressed', b.dataset.i === pick));
      if (pick === 'tied') {
        $('#isleinfo').innerHTML =
          `<div><h2>Something is tied down</h2><p>It’s big, and it’s been at the bottom of the sea for a very long time. One Knot would let it up. The Knots are behind the old stone doors, and there’s one of those on every island.</p></div>${s.spots.door ? '<button class="big go" data-door>Show me the door</button>' : ''}`;
        return;
      }
      const id = pick,
        I = ISLES[id],
        p = progress(s, id),
        here = id === s.isle,
        can = canSail(s, id),
        known = here || can || p.visited;
      if (id === 'own') {
        const met = Object.keys(s.own?.met || {}).length;
        $('#isleinfo').innerHTML =
          `<div><h2>${esc(s.own?.name || I.name)}</h2><p>${p.visited ? 'The one nobody finished. It’s yours to shape.' : 'This wasn’t here before. It’s a bare sandbank, and it’s yours to shape however you like.'}</p>${p.visited ? `<ul class="facts"><li>${met} of ${WILD_IDS.length} wild things have moved in</li><li>${Object.keys(s.knots).length} of ${Object.keys(KNOTS).length} Knots undone, each one something new to build with</li></ul>` : ''}</div>${here ? '<p class="soft">You are here.</p>' : `<button class="big go" data-go="own">${p.visited ? 'Go back there' : 'Set off'}</button>`}`;
        return;
      }
      const T = I.titan && TITANS[I.titan],
        medals = I.trials.map(
          (t) =>
            `${TRIALS[t].name}: ${s.medals?.[t]?.medal >= 0 ? MEDALS[s.medals[t].medal].toLowerCase() : 'no medal yet'}`,
        );
      $('#isleinfo').innerHTML = known
        ? `<div><h2>${I.name}${p.visited ? ` <small>${done.isles[id].pct}% done</small>` : ''}</h2><p>${I.blurb}</p>${p.visited ? `<ul class="facts"><li>${p.won} of ${p.of} villages believe</li>${T ? `<li>${p.giant === 'open' ? 'A giant is still unsettled here' : `${T.name} is ${p.giant === 'happy' ? 'a friend' : 'beaten'}`}</li>` : ''}<li>${p.stones} of ${I.glyphs.length} carved stones</li><li>${p.shells} of 5 singing shells</li><li>${Object.keys(KNOTS).filter((k) => KNOTS[k].isle === id && s.knots?.[k]).length} of 3 Knots undone</li>${s.tiny.been ? `<li>${beadCount(s, id)} of ${BEADS} lost beads</li><li>${s.tiny.hide[id] ? `Hide and seek won in ${s.tiny.hide[id]} seconds` : 'Hide and seek not won yet'}</li>` : ''}<li>${medals.join('. ')}</li>${this.ui.post.isleLine(id)}${this.ui.little.kin.isleLine(id)}</ul>` : ''}</div>${here ? '<p class="soft">You are here.</p>' : `<button class="big go" data-go="${id}">${p.visited ? 'Go back there' : 'Set off'}</button>`}`
        : `<div><h2>Somewhere past the fog</h2><p>${I.needs - n === 1 ? 'Finish one more island' : `Finish ${I.needs - n} more islands`} and your creature will be big enough to wade out there.</p></div>`;
    };
    info();
    el.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a === 'close') this.close();
      else if (b.dataset.a === 'sofar') {
        const home = this.ui.home.back;
        this.ui.home.back = null;
        this.close();
        this.ui.home.back = home;
        this.sofar();
      } else if (b.dataset.i) {
        pick = b.dataset.i;
        info();
      } else if ('door' in b.dataset) {
        this.ui.home.back = null;
        this.close();
        this.g.controls.seeTo(s.spots.door.x, s.spots.door.z, 30);
      } else if (b.dataset.go) {
        this.open = this.charting = false;
        this.g.sail(b.dataset.go);
      }
    };
  }
  // How much of everything there is has been done, and where the rest of it is.
  sofar() {
    if (!this.g.playing || this.g.sailing || this.g.paused || this.w.s.trial || this.w.s.tussle) return;
    const t = tally(this.w.s),
      bar = (n, of) => `<span class="bar"><i style="width:${(n / of) * 100}%"></i></span>`,
      way = (p) =>
        p.n < p.of && wayTo(this.w, p.id, this.g.controls.cam.focus)
          ? `<button class="link" data-way="${p.id}" aria-label="Show me: ${p.hidden ? 'something you haven’t found yet' : p.name}">Show me</button>`
          : '';
    const el = this.card(
      `<header class="bar-head"><h1>${t.pct}% done</h1><button data-a="close">Close</button></header>${bar(t.n, t.of)}<p class="lead">${t.n >= t.of ? 'That’s everything there is. All of it.' : `${t.n} of ${t.of} things. Here’s where the rest of them are.`}</p><div class="sofar">${[...t.parts.filter((p) => p.n < p.of), ...t.parts.filter((p) => p.n >= p.of)].map((p) => `<div class="${p.n >= p.of ? 'all' : ''}"><h2>${p.hidden ? 'Something you haven’t found yet' : p.name}<b>${p.hidden ? '?' : `${p.n} of ${p.of}`}</b></h2>${bar(p.n, p.of)}<p>${p.hidden ? SECRET[p.id] : p.left || 'Every one of them.'}</p>${way(p)}</div>`).join('')}</div>${
        this.w.s.tiny || ravelOpen(this.w.s)
          ? `<h2 class="fun">Just for fun</h2><p>${this.w.s.tiny?.been ? 'Letters, things to do while you’re small, and what’s under the doors.' : 'Letters, things to do once you’ve gone small, and what’s under the doors. Press X on any island to go small.'} They don’t change the number at the top.</p><div class="sofar">${extras(
              this.w.s,
            )
              .map(
                (p) =>
                  `<div class="${p.n >= p.of ? 'all' : ''}"><h2>${p.name}<b>${p.n} of ${p.of}</b></h2>${bar(p.n, p.of)}${way(p)}</div>`,
              )
              .join('')}</div>`
          : ''
      }`,
      { wide: true, cls: 'donecard' },
    );
    this.charting = !!this.ui.home.back;
    el.onclick = (e) => {
      if (e.target.closest('[data-a="close"]')) return void this.close();
      const id =
        e.target.closest('[data-way]')?.dataset.way ||
        $('[data-way]', e.target.closest('.sofar > div') || el)?.dataset.way;
      if (id && e.target.closest('.sofar > div')) this.go(wayTo(this.w, id, this.g.controls.cam.focus), id);
    };
  }
  // Closes whatever's up and goes there. `way` comes from ways.js.
  go(way, what) {
    if (!way) return;
    this.ui.home.back = null;
    this.close();
    if (way.at) {
      const { x, z } = way.at,
        hidden = what === 'shells' || what === 'finery'; // finding those is the game, so only the right part of the island
      this.g.controls.seeTo(x + (hidden ? 7 : 0), z + (hidden ? 7 : 0), hidden ? 42 : 30);
      if (what === 'shells')
        this.ui.toast('There’s a singing shell around here somewhere. Look for something pink.', 'plain', 'reply');
    } else if (way.isle) this.chart(way.isle);
    else if (way.village) this.village(way.village);
    else if (way.guide) this.ui.shaper.guide();
    else if (way.small) this.ui.small.enter();
    else if (way.letter) this.ui.post.read(way.letter);
    else if (way.mind) this.ui.openMind(way.mind);
  }
  // All forty winks.
  forty(w) {
    if (this.g.world !== w || !this.g.playing) return;
    if (this.g.paused || w.s.trial || w.s.tussle) return void setTimeout(() => this.forty(w), 2000);
    const c = w.s.creature,
      N = esc(c.name);
    this.g.sound('medal');
    this.card(
      `<h1>Forty winks</h1><div class="then one"><figure><img src="${this.g.picture(c, { px: 200, close: true })}" alt=""><figcaption>${N}, very well rested</figcaption></figure><div><p>You’ve found every wink in every one of ${N}’s dreams. Nobody has ever slept better.</p><p>From now on, gold drifts up out of its dreams whenever it naps. There’s something new for your nails, too.</p></div></div><button class="big go" data-a="close">Keep playing</button>`,
      { wide: true },
    );
  }
  // The very last thing has been done.
  everything(w) {
    if (this.g.world !== w || !this.g.playing) return;
    if (this.g.paused || w.s.trial || w.s.tussle) return void setTimeout(() => this.everything(w), 3000);
    const c = w.s.creature,
      room = Math.max(1, c.size);
    this.card(
      `<h1>That’s everything</h1><div class="then"><figure><img src="${this.g.picture({ species: c.species, align: 0, size: 1 }, { px: 200, room })}" alt=""><figcaption>The day it hatched</figcaption></figure><figure><img src="${this.g.picture(c, { px: 200, room })}" alt=""><figcaption>${esc(c.name)} now</figcaption></figure><div><p>Every village, every story, every giant. Every door, and every Knot behind it. Somebody lives under each leaf of an island that wasn’t there when you started.</p><p>${esc(c.name)} has been there for all of it, and would like to know what’s for dinner.</p></div></div><button class="big go" data-a="close">Keep playing</button>`,
      { wide: true },
    );
  }
  // On the way: its picture wades along the shell road. Only a transform moves, so it keeps going while the next island is being made.
  voyage(from, to) {
    const s = this.w.s,
      c = s.creature,
      as = (id) =>
        id === 'own' ? { ...ISLES.own, name: esc(s.own?.name || ISLES.own.name), look: OWN_LOOK } : ISLES[id],
      A = as(from),
      B = as(to),
      flip = SPOTS[to][0] < SPOTS[from][0],
      land = (id, I, side) =>
        `<div class="port ${side}"><svg viewBox="0 0 80 70" width="190" height="166" aria-hidden="true"><path d="${BLOBS[id]}" fill="${I.look.land[1]}" fill-rule="evenodd" stroke="${I.look.land[0]}" stroke-width="5"/></svg><b>${I.name}</b></div>`;
    const waves = Array.from(
        { length: 11 },
        (_, i) => `<i style="left:${(i * 37 + 9) % 94}%;top:${(i * 23 + 11) % 84}%;animation-delay:${-i * 0.37}s"></i>`,
      ).join(''),
      steps = Array.from(
        { length: 9 },
        (_, i) => `<circle cx="${8 + i * 10.5}" cy="${20 + Math.sin(i * 0.9) * 6}" r="2.1"/>`,
      ).join('');
    this.ui.show(
      `<div class="card wide voyage"><p class="lead">${esc(c.name)} wades ${progress(s, to).visited ? 'back' : 'out'} along the shell road to ${B.name}…</p><div class="sea-scene ${flip ? 'flip' : ''}">${waves}<svg class="road" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">${steps}</svg>${land(from, A, 'a')}${land(to, B, 'b')}<div class="wader"><img src="${this.g.picture(c, { px: 150, close: true })}" alt="" width="104" height="104"></div></div></div>`,
    );
  }
  arrive(w) {
    if (w.s.isle === 'own') return this.ui.shaper.arrive(w);
    const I = w.isle,
      T = I.titan && TITANS[I.titan];
    if (!w.arrived) return this.ui.post.ashore(w) || this.ui.toast(`Back on ${I.name}.`, 'good');
    this.card(
      `<h1>${I.name}</h1><p class="lead">${I.blurb}</p><ul class="facts"><li><b>${I.villages.length} villages</b> that have never heard of you: ${I.villages.map((v) => v.name).join(', ')}.</li>${T ? '<li><b>Something very large is asleep here.</b> It will wake before long, and sooner if a village believes in you. You can make friends with it, or fight it. Both work.</li>' : ''}<li><b>Trouble to watch for:</b> ${TROUBLE[I.hazard]}. The right miracle stops it.</li><li><b>${I.glyphs.length} carved stones</b> with new miracles, five singing shells, and ${I.trials.length > 1 ? 'two rings' : 'a ring'} of standing stones to try your luck at.</li></ul><button class="big go" data-a="close">Let’s go</button>`,
      { wide: true },
    );
  }

  // ---- challenges --------------------------------------------------------------------------------
  askTrial(id) {
    const T = TRIALS[id],
      best = this.w.s.medals?.[id],
      takes = marks(this.w, id);
    if (!this.w.s.creature) return;
    const s = this.card(
      `<h1>${T.name}</h1><p class="lead">${T.text}</p><div class="medals">${MEDALS.map((m, i) => `<div class="medal m${i} ${best?.medal >= i ? 'got' : ''}"><b>${m}</b><span>${T.timed ? `under ${takes[i]} s` : `${takes[i]} points`}</span></div>`).join('')}</div>${best?.best !== undefined ? `<p>Your best: ${score(T, best.best)}</p>` : ''}${T.prize && !this.w.s.bag?.includes(T.prize) ? `<p class="soft">Silver or better wins ${esc(this.w.s.creature.name)} something to wear: ${FINERY[T.prize].name.toLowerCase()}.</p>` : T.prize ? '' : '<p class="soft">Nothing to wear for this one. Medals fill up your Wonder, though.</p>'}<div class="row"><button class="big" data-a="close">Not now</button><button class="big go" data-a="go">Start</button></div>`,
    );
    s.onclick = (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a) this.close();
      if (a === 'go') startTrial(this.w, id);
    };
  }
  trialOn(id) {
    const T = this.w.s.trial,
      C = this.g.controls,
      far = { rings: 60, dash: 74, finale: 92 }[id];
    if (far) {
      C.flyTo(T.x, T.z, far);
      C.want.yaw = 0.5;
      C.want.pitch = 0.85;
      C.follow = true;
    } else {
      // Everything you need, from high enough to see over a dune.
      const ring =
          id === 'pearls'
            ? [0, 1, 2, 3, 4, 5].map((i) => ({ x: T.x + Math.cos(i * 1.05) * 21, z: T.z + Math.sin(i * 1.05) * 21 }))
            : [],
        bits = [
          T.heap,
          ...(T.heaps || []),
          T.bed,
          ...(T.targets || []),
          ...(T.tables || []),
          ...(T.pins || []),
          ...(T.shells || []),
          ...(T.holes || []),
          ...(T.fires || []),
          ...(id === 'pearls' ? [] : (T.ids || []).map((i) => this.w.get(i))),
          ...ring,
        ];
      C.frame(
        [{ x: T.x, z: T.z }, ...bits.filter(Boolean).map((p) => ({ x: p.x, z: p.z }))],
        T.bed ? 0 : 0.5,
        0.85,
        34,
      );
    }
  }
  trialOver(e) {
    const T = TRIALS[e.id],
      got = MEDALS.findIndex((m) => m.toLowerCase() === e.medal),
      takes = marks(this.w, e.id),
      next = takes[got + 1];
    const s = this.card(
      `<h1>${!e.finished ? (this.gaveUp ? 'Another time, then' : 'Out of time') : got >= 0 ? `${MEDALS[got]}!` : (T.timed ? e.score < takes[0] * 1.4 : e.score >= takes[0] * 0.6) ? 'So close' : 'Not this time'}</h1><p class="lead">${T.name}: ${e.finished ? score(T, T.timed ? e.score : Math.round(e.score)) : 'not finished this time'}.${e.better && (T.timed || e.score > 0) ? ' That’s your best yet.' : e.best ? ` Your best is ${score(T, e.best)}.` : ''}</p>${next !== undefined ? `<p class="soft">${MEDALS[got + 1]} needs ${T.timed ? `under ${next} seconds` : `${next} points`}.</p>` : ''}${e.prize ? `<p><b>${esc(this.w.s.creature.name)} won something to wear: ${FINERY[e.prize].name.toLowerCase()}.</b> Look under More, then Wardrobe.</p>` : ''}<div class="row"><button class="big" data-a="again">Try again</button><button class="big go" data-a="close">Done</button></div>`,
    );
    s.onclick = (ev) => {
      const a = ev.target.closest('button')?.dataset.a;
      if (a) this.close();
      if (a === 'again') startTrial(this.w, e.id);
    };
  }

  // ---- villages ------------------------------------------------------------------------------------
  // One that doesn't believe yet: what would change its mind.
  unwon(v) {
    const w = this.w,
      s = w.s,
      N = esc(s.creature?.name || 'your creature'),
      want = {
        food: 'Food. Carry some over, or cast Bounty on them.',
        wood: 'Wood. Set a tree down by their storehouse.',
        rain: 'Rain on their fields.',
        wonder: 'A miracle. Any miracle, as long as it’s one they haven’t seen too often.',
      }[v.want],
      story = Object.keys(s.wishes.open)
        .map((id) => wishInfo(w, id))
        .find((o) => o.vid === v.id),
      bored = Object.entries(v.seen || {})
        .filter(([k, n]) => MIRACLES[k] && n >= 2)
        .sort((a, b) => b[1] - a[1])[0],
      R = v.rival > 0 && rivalHere(w);
    return `<div class="win"><h2>How to win them over</h2><ul class="facts">
<li><b>What they need now:</b> ${want && v.pop ? `${want}${v.want === 'wonder' ? '' : ' Giving people what they ask for impresses them more.'}` : 'nothing special. Ask again in a while.'}</li>
<li><b>Granting wishes counts most.</b> One is usually worth several miracles. ${story ? `They’re wishing now: “${esc(story.title)}.” <button class="link" data-story="${esc(story.id)}">Show me</button>` : 'They haven’t made one just now, but they will.'}</li>
<li><b>The same miracle again counts for less.</b> ${bored ? `They’ve seen ${MIRACLES[bored[0]].name} a lot lately, so try another.` : 'Keep surprising them.'}</li>
<li><b>${N} counts too.</b> A dance wins love, and a roar wins fear. Both are belief.</li>${R ? `<li><b>${esc(RIVALS[R.id].name)} wants them as well,</b> so you need ${needed(v)} instead of 60.</li>` : ''}
${w.canTouch(v.x, v.z) ? '' : `<li><b>They’re out of your reach from here.</b> Point at the village and press C. Your power goes wherever ${N} goes.</li>`}</ul>
<p class="soft">Once they believe in you, you can choose what they build: a well, a school, a storm bell and more.</p></div>`;
  }
  village(vid) {
    if (this.g.paused || this.w.s.trial) return;
    const w = this.w,
      v = w.s.villages.find((o) => o.id === vid);
    if (!v) return;
    const s = this.card(''),
      draw = () => {
        s.firstChild.innerHTML = `<header class="bar-head"><h1>${esc(v.name)}</h1><button data-a="close">Close</button></header><p class="lead">${Number(v.pop)} ${v.pop === 1 ? 'person' : 'people'}, ${Math.floor(v.food)} food, ${Math.floor(v.wood)} wood. ${v.faithful ? 'They believe in you.' : `Belief ${Math.round(belief(v))} of ${needed(v)}.`}</p>
<div class="feel"><span class="bar two"><i class="love" style="width:${Math.round(v.love)}%"></i><i class="fear" style="width:${Math.round(v.fear)}%"></i></span><p><span class="love">Love ${Math.round(v.love)}</span><span class="fear">Fear ${Math.round(v.fear)}</span> Both count as belief.</p></div>
${
  !v.faithful
    ? this.unwon(v)
    : `<div class="builds">${Object.entries(TOWN)
        .map(([k, T]) => {
          const no = whyNot(w, v, k),
            up = w.s.buildings.find((b) => b.vid === v.id && b.kind === k);
          return `<button data-b="${k}" ${no ? 'aria-disabled="true"' : ''} class="${up ? 'built' : ''}"><b>${T.name}</b><span>${T.text}</span><em>${up ? (up.progress < 1 ? `Going up, ${Math.round(up.progress * 100)}%` : 'Built') : no || `Build it for ${T.wood} wood`}</em></button>`;
        })
        .join('')}</div>`
}<button class="link" data-a="go">Fly there</button>`;
      };
    draw();
    this.ui.dress(s);
    s.firstChild.classList.add('wide');
    s.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a === 'close') this.close();
      else if (b.dataset.a === 'go') {
        this.close();
        this.g.controls.flyTo(v.x, v.z, 40);
      } else if (b.dataset.story) {
        const at = wishInfo(w, b.dataset.story).at;
        this.close();
        this.ui.turnTo(b.dataset.story);
        if (at) this.g.controls.seeTo(at.x, at.z, 30);
      } else if (b.dataset.b) {
        if (build(w, v.id, b.dataset.b)) this.close();
        else this.g.sound('nope');
      }
    };
  }

  // ---- the creature ----------------------------------------------------------------------------------
  knacks() {
    const c = this.w.s.creature,
      trio = c?.choices?.[0],
      first = !c?.knacks?.length,
      N = esc(c?.name);
    if (!trio || this.g.paused) return;
    this.w.s.heard ||= {};
    this.w.s.heard.firstknack ??= Math.round(this.w.s.t);
    const s = this.card(
      `<div class="grown"><img src="${this.g.picture(c, { px: 150, close: true })}" alt="" width="112" height="112"><div><h1>${first ? `${N} is growing up` : 'A new knack'}</h1><p class="lead">${first ? `It’s ready to be really good at something. Pick one knack, and ${N} keeps it for good.` : `${N} is ready for another knack. Pick one for it to keep for good.`}</p></div></div><div class="builds three">${trio.map((k) => `<button data-k="${k}"><b>${KNACKS[k].name}</b><span>${knackText(k)}</span></button>`).join('')}</div><button class="link" data-a="close">Decide later</button>`,
      { wide: true },
    );
    s.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a) this.close();
      else if (b.dataset.k) {
        this.close();
        chooseKnack(this.w, b.dataset.k);
      }
    };
  }
  // Pictures of the creature take a moment each, so a panel full of them is filled in one per frame. `pic` leaves a space for one.
  pic(look, opts, px) {
    this.looks.push([look, opts]);
    return `<img data-pic="${this.looks.length - 1}" alt="" width="${px}" height="${px}">`;
  }
  fill(root) {
    const list = [...root.querySelectorAll('img[data-pic]')],
      looks = this.looks,
      turn = (this.turn = (this.turn || 0) + 1);
    const next = () => {
      const i = list.shift();
      if (!i || this.turn !== turn || !i.isConnected || !this.w) return;
      const [look, opts] = looks[i.dataset.pic];
      i.src = this.g.picture(look, opts);
      requestAnimationFrame(next);
    };
    next();
  }
  wardrobe() {
    const s = this.w.s,
      c = s.creature,
      bag = s.bag || [];
    this.looks = [];
    const face = lookOf(c);
    face.size = 1;
    face.fat = Math.round(face.fat * 5) / 5;
    face.align = Math.round(face.align * 5) / 5;
    return `${this.paintbox()}<h3>Things to wear</h3><p>${bag.length ? 'Click something to put it on or take it off.' : 'Singing shells and challenge medals both win things to wear.'}</p><div class="wardrobe">${Object.entries(
      FINERY,
    )
      .sort((a, b) => bag.includes(b[0]) - bag.includes(a[0]))
      .map(([id, F]) => {
        const have = bag.includes(id),
          on = c.wear?.[F.slot] === id;
        return `<button data-w="${id}" aria-pressed="${on}" ${have ? '' : 'aria-disabled="true"'}>${have ? this.pic({ ...face, str: 0.1, wear: { [F.slot]: id } }, { px: 130, close: F.slot === 'head' || F.slot === 'face' || F.slot === 'neck', turn: id === 'firstknot' ? 2.7 : undefined }, 130) : ''}<b>${F.name}</b><span>${have ? (on ? `Wearing it on its ${F.slot}` : `Click to put it on its ${F.slot}`) : `Not found yet. ${this.whence(F.from)}`}</span></button>`;
      })
      .join('')}</div>`;
  }
  paintbox() {
    const s = this.w.s,
      c = s.creature,
      have = paints(s),
      on = c.paint;
    return `<h3>Paint</h3><p>${have.length >= Object.keys(PAINTS).length ? 'You’ve found every pattern there is.' : Object.keys(PAINTS).every((p) => have.includes(p) || DEEP.includes(p)) ? 'The last few patterns are a long way down, under the doors.' : 'Every island’s old door is hiding a new pattern.'}</p><div class="tints" role="group" aria-label="Color">${TINTS.map((t, i) => `<button data-c="${i}" aria-label="${TINT_NAMES[i]}" title="${TINT_NAMES[i]}" aria-pressed="${on?.c === i}" style="background:${t}"></button>`).join('')}</div><div class="paints"><button data-p="" aria-pressed="${!on}">No paint</button>${have.map((p) => `<button data-p="${p}" aria-pressed="${on?.p === p}">${PAINTS[p]}${this.ui.freshPaint === p ? ' <i class="new">New</i>' : ''}</button>`).join('')}</div>`;
  }
  // The creature as it was at every moment worth keeping.
  album() {
    this.looks = [];
    const s = this.w.s,
      list = [...(s.album || [])].reverse(),
      room = Math.max(1.6, Math.ceil(s.creature.size));
    if (!list.length)
      return '<p>Nothing yet. Big moments get their picture kept here, so you can look back at how it has changed.</p>';
    return `<p>How ${esc(s.creature.name)} has changed, newest first.</p><div class="album">${list.map((m) => `<figure>${this.pic({ str: 0.1, ...m.look }, { px: 150, room: Math.max(room, m.look.size) }, 150)}<figcaption><b>Day ${Number(m.day)}</b>${esc(m.text)}</figcaption></figure>`).join('')}</div>${this.ui.little.family()}`;
  }
  // No spoiling islands that are still a question mark on the chart.
  whence(from) {
    const s = this.w.s;
    for (const [id, I] of Object.entries(ISLES))
      if (id !== s.isle && !progress(s, id).visited && !canSail(s, id))
        from = from.replace(new RegExp(`(on|in) ${I.name}`), 'on an island past the fog');
    return from;
  }
  journal() {
    const s = this.w.s,
      c = s.creature,
      I = this.w.isle,
      found = s.shells.filter((g) => g.found);
    const log = this.ui.news.log.map((n) => `<li class="${n.tone}">${esc(n.text)}</li>`);
    return `<h3>What happened lately</h3>${log.length ? `<ul class="log">${log.slice(0, 6).join('')}</ul>` : '<p>Nothing much. It’s early.</p>'}<h3>${esc(c.name)}, ${ageName(c).toLowerCase()}</h3><p>${c.knacks?.length ? c.knacks.map((k) => `<b>${KNACKS[k].name}.</b> ${knackText(k)}`).join('<br>') : 'No knacks yet. It gets to pick one each time it has a growth spurt.'}</p>
${s.isle === 'own' ? '' : `<h3>Singing shells on ${I.name}, ${found.length} of ${s.shells.length}</h3><p>${found.length ? found.map((g) => `“${LORE[s.isle][g.n % 5]}”`).join('<br>') : 'They glitter pink. Birds, or a creature with a nose for it, can point them out.'}</p>${found.length < s.shells.length ? `<p class="soft">Find all five to win the ${FINERY[shellPrize(s.isle)].name.toLowerCase()}.</p>` : ''}`}
<h3>The giants’ song</h3><p>${s.verses?.length ? s.verses.map((id) => `“${TITANS[id].verse}”`).join('<br>') : 'Nobody remembers how it goes. Yet.'}</p><h3>Stories</h3><p>${talesTold(s)} settled so far${talesIn(s.isle) ? `, ${Object.keys(s.wishes.done).length} of ${talesIn(s.isle)} on this island` : ''}.</p>${log.length > 6 ? `<h3>Before that</h3><ul class="log">${log.slice(6).join('')}</ul>` : ''}`;
  }

  // ---- things that show while you play ------------------------------------------------------------------
  hud() {
    const w = this.w,
      s = w.s,
      T = s.titan,
      gi = $('#giant'),
      tr = $('#trial'),
      st = $('#storm'),
      c = s.creature;
    $('#chartbtn').hidden = !this.chartReady || !!s.trial;
    $('#chartbtn').classList.toggle('new', this.unsailed);
    if (s.trial?.ask && s.trial.count <= 0 && !this.g.paused && !this.g.controls.casting)
      this.g.controls.setCasting(true); // this challenge is all drawing
    $('#knackbtn').hidden = !c?.choices?.length || !!s.trial;
    const up = awake(T) && !s.trial;
    gi.hidden = !up;
    if (up) {
      const N = TITANS[T.id];
      this.ui.put('#giant b', N.name);
      $('#giant .calm').style.width = `${T.calm / 2}%`;
      $('#giant .hurt').style.width = `${T.hurt / 2}%`;
      this.ui.put('#giant p', N.hint);
      this.ui.put('#gc', `Calm ${Math.round(T.calm)}`);
      this.ui.put('#gh', `Beaten ${Math.round(T.hurt)}`);
    }
    const p = s.peril,
      P = PERILS[w.isle.hazard],
      stormy = p && (p.on || p.warned) && !s.trial;
    st.hidden = !stormy;
    $('#seestorm').hidden = !(stormy && P.at);
    if (stormy) {
      this.ui.put('#storm b', p.on ? P.name.replace(/([^!])$/, '$1.') : `${P.name.replace(/!$/, '')}, any moment now.`);
      this.ui.put(
        '#storm span',
        w.isle.hazard === 'murks'
          ? `${s.god.skills.lantern ? 'Lantern light turns them into glims' : 'Fling them, or bring your creature close to scare them off'}. ${Math.max(0, Math.ceil(p.t))} s`
          : `${stopWith(P, s.god.skills)} ${Math.max(0, Math.ceil(p.t))} s`,
      );
    }
    const t = s.trial;
    tr.hidden = !t;
    if (!t) {
      $('#ask').hidden = true;
      this.asked = null;
    }
    document.body.classList.toggle('trialing', !!t);
    if (t) {
      const D = TRIALS[t.id];
      this.ui.put('#trial h2', D.name);
      this.ui.put('#trial .time', t.count > 0 ? Math.ceil(t.count) : clock(D.timed ? t.t : trialClock(w)));
      this.ui.put('#trial .score', D.timed ? `${t.n} of ${t.of}` : `${t.n} ${t.n === 1 ? 'point' : 'points'}`);
      this.ui.put(
        '#trial p',
        t.count > 0
          ? D.text
          : t.said || (D.timed ? `Gold under ${marks(w, t.id)[2]} s` : `Gold at ${marks(w, t.id)[2]}`),
      );
      const ask = t.count <= 0 && t.ask;
      $('#ask').hidden = !ask;
      if (ask && this.asked !== t.ask) {
        this.asked = t.ask;
        $('#ask').innerHTML =
          `${this.ui.glyph(MIRACLES[t.ask].shape, 88)}<span>Draw this: ${MIRACLES[t.ask].name}</span>`;
      }
      if (!ask) this.asked = null;
    }
  }
  quitTrial() {
    this.gaveUp = true;
    endTrial(this.w, false);
    this.gaveUp = false;
  }
}
