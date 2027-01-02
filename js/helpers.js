// Posset and Urk: when they speak, what about, and being thrown across the screen. Their lines are in talk.js.
// Each line is said once in a game (`s.heard`), so they never nag. Tips can come back, but not often.
import { WILD } from './sim/unmade.js';
import { tight } from './screen.js';
import { words } from './words.js';
import {
  IDEAS,
  LETTER_TALK,
  TROUBLE_TALK,
  TALK,
  DOOR_TALK,
  ISLE_TALK,
  TITAN_TALK,
  PERIL_TALK,
  TALE_TALK,
  RIVAL_TALK,
  POKE,
} from './talk.js';
import { rivalHere } from './sim/rivals.js';
import { MIRACLES, belief, needed } from './sim/world.js';
import { LESSONS, wishInfo } from './sim/wishes.js';
import { TOWN, canBuild, whyNot } from './sim/town.js';
import { TRIALS } from './sim/trials.js';
import { ASKS, ASK_IDS } from './sim/snaps.js';
import { winksAll } from './sim/winks.js';
import { WILD_IDS, ownOpen } from './sim/unmade.js';
import { ISLES } from './sim/isles.js';
import { wayTo } from './ways.js';
import { met, pacing } from './pace.js';
import { awake } from './sim/titans.js';
import { TITANS } from './sim/titans.js';
import { LETTERS } from './sim/letters.js';
import { loadAll, sync, saveAll } from './store.js';
import { HelpersView, sculptPair } from './view/helpersView.js';
import { clamp } from './util.js';
import { DOORS, theBall, record } from './sim/play.js';
import { ravelOpen } from './sim/ravel.js';
import { HINTS } from './talk.js';
import * as audio from './audio.js';

const $ = (s) => document.querySelector(s),
  NAMES = { p: 'Posset', u: 'Urk' };
const NEEDED = new Set([
    'hello',
    'helloAgain',
    'egg',
    'feed',
    'wood',
    'cast',
    'teach',
    'call',
    'lessonsDone',
    'skipped',
    'wonder',
    'hungry',
    'famine',
    'fire',
    'straw',
    'tussle',
    'whelk',
    'canbuild',
    'eaten',
    'small',
    'ravel',
  ]),
  RINGSIDE = new Set(['straw', 'tussle', 'tricked', 'wonbout', 'lostbout']); // still said when they're set to talk less
const ALARM = new Set(['burning', 'ate']);
const useful = (k) => NEEDED.has(k) || ALARM.has(k) || /^(stuck_|titan_|peril_|rival_)/.test(k);

const fill = (t, x) => t?.replace(/\{(\w)\}/g, (all, k) => x[k] ?? all);

export class Helpers {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
    this.view = null;
    this.queue = [];
    this.now = null;
    this.rest = 0;
    this.look = 0;
    this.pokes = 0;
    this.at = { p: { x: -200, y: 30, vx: 0, vy: 0, gone: 0 }, u: { x: -260, y: 30, vx: 0, vy: 0, gone: 0 } };
  }
  get level() {
    return loadAll().settings.helpers || 'all';
  }
  choose(level) {
    sync().settings.helpers = level;
    saveAll();
    if (level === 'off') this.quiet();
    else if (!this.view && this.g.playing) this.enter();
  }
  get w() {
    return this.g.world;
  }
  get heard() {
    return (this.w.s.heard ||= {});
  }

  // Gets the pair ready a little at a time, from the title on. A game that's opened before they're done starts without them,
  // and they walk on when they are.
  prepare() {
    if (this.level === 'off' || this.view) return;
    return (this.coming ||= this.make().catch((e) => {
      console.warn(e);
      this.coming = null;
    }));
  }
  async make() {
    const pair = new HelpersView(await sculptPair());
    await Promise.race([this.g.renderer.compileAsync(pair.scene, pair.cam), new Promise((r) => setTimeout(r, 30000))]);
    this.view = pair;
  }
  // A game has just been opened.
  enter() {
    this.quiet();
    this.rest = 1.2;
    this.stuck = 0;
    this.ateAt = undefined; // that was another game
    this.snap = this.count();
    const s = this.w.s;
    for (const k of ['p', 'u'])
      Object.assign(this.at[k], { gone: 0, x: k === 'p' ? -90 : -190, vx: 0, vy: 0, spin: 0, held: false });
    if (this.level === 'off') return;
    if (!this.view) this.prepare();
    else if (!this.drawn) {
      this.drawn = true;
      const a = { y: 300, size: 66 };
      this.view.render(this.g.renderer, 0.01, { p: { ...a, x: 300 }, u: { ...a, x: 500 } }, { x: 0, y: 0 });
    } // drawn once behind the loading card, so walking on doesn't stall the game
    if (s.wishes.lesson >= LESSONS.length && !s.heard?.hello) this.say('helloAgain');
    else if (!s.creature) this.say('hello');
    if (ISLE_TALK[s.isle]) this.say(`isle_${s.isle}`, {}, ISLE_TALK[s.isle]);
  }
  // Something they were waiting to say isn't true any more.
  drop(key) {
    this.queue = this.queue.filter((q) => q.key !== key);
  }
  quiet() {
    this.queue = [];
    this.now = null;
    const b = $('#says');
    if (b) b.hidden = true;
  }

  say(key, vars = {}, lines = TALK[key], { again = 0, soon = false, now = false, way } = {}) {
    const L = this.level,
      s = this.w?.s;
    if (!lines || L === 'off' || !s || (L === 'few' && !useful(key))) return false;
    const h = this.heard;
    if (
      (h[key] !== undefined && !(again && s.t - h[key] > again)) ||
      this.now?.key === key ||
      this.queue.some((q) => q.key === key)
    )
      return false;
    const item = {
      key,
      way,
      until: s.t + (useful(key) || key.startsWith('tale_') ? 150 : 60),
      lines: lines.map((l) => ({
        who: l[0],
        text: l
          .slice(2)
          .replaceAll('{n}', s.creature?.name || 'your creature')
          .replaceAll('{v}', vars.v || ''),
      })),
    };
    if (soon) {
      this.queue = this.queue.filter((q) => useful(q.key));
      this.queue.unshift(item);
      this.queue.sort((a, b) => ALARM.has(b.key) - ALARM.has(a.key)); // nothing goes ahead of an alarm
      if (this.now && (now || !useful(this.now.key))) this.next(true);
    } else this.queue.push(item);
    return true;
  }
  // Still worth saying? Not a lesson that's over, or a wish that has been settled.
  timely(q) {
    const s = this.w.s,
      L = LESSONS.findIndex((l) => l.id === q.key.replace('stuck_', '')),
      tale = q.key.startsWith('tale_') && q.key.slice(5);
    return (
      q.until > s.t &&
      !(L >= 0 && (s.won || s.wishes.lesson !== L)) &&
      !(tale && !s.wishes.open[tale]) &&
      !(q.key === 'small' && s.tiny.been) &&
      !(['hum', 'asleep'].includes(q.key) && s.tiny.slept)
    ); // already found out
  }
  // Something said straight away, whatever else was going on: an answer to a click.
  answer(who, text, way) {
    this.now = { key: 'answer', lines: [{ who, text }], i: -1, way };
    this.line();
  }
  line() {
    const n = this.now;
    n.i++;
    const l = n.lines[n.i];
    if (!l) return this.next();
    if (this.at[l.who].gone) return this.line();
    n.left = 2.5 + l.text.length * 0.07 + (n.way ? 3 : 0);
    $('#sayshow').hidden = !n.way;
    const b = $('#says');
    b.hidden = false;
    b.className = `panel ${l.who}`;
    $('#says b').textContent = NAMES[l.who];
    $('#says p').textContent = words(l.text);
    audio.babble(l.who, l.text.length);
  }
  next(cut) {
    const was = this.now;
    this.now = null;
    $('#says').hidden = true;
    if (!cut && was) this.rest = was.key === 'answer' ? 3 : this.level === 'all' ? 5 : 2;
  }

  // ---- noticing things -------------------------------------------------------------------------
  count() {
    const s = this.w.s,
      t = s.stats;
    return { thrown: t.thrown, eaten: t.eaten, praise: t.praise, scold: t.scold };
  }
  listen(w) {
    const on = (e, f) =>
      w.on(e, (d) => {
        if (this.g.playing && this.w === w) f(d);
      });
    on('hatched', () => this.say('hatched', {}, undefined, { soon: true }));
    on('faithful', (v) => this.say('believer', { v: v.name }));
    on('lostFaith', (v) => this.say('lost', { v: v.name }));
    on('creatureLearned', () => this.say('copied'));
    on('wonders', () => this.say('wonders'));
    on('kept', (e) => e.first && this.say('exception'));
    on('knack', () => this.say('knack'));
    on('finery', () => this.say('finery'));
    on('shell', () => this.say('shell'));
    on('project', () => this.say('build'));
    on('trial', (e) => {
      if (e.st === 'start') this.say('trial');
      else if (e.medal) this.say('medal');
    });
    on('wish', ({ id }) => this.say(`tale_${id}`, {}, TALE_TALK[id]));
    on('titan', ({ id, st }) => {
      if (st === 'wake') this.say(`titan_${id}`, {}, TITAN_TALK[id], { soon: true });
    });
    on('peril', ({ kind, st }) => {
      if (st === 'warn') this.say(`peril_${kind}`, {}, PERIL_TALK[kind], { soon: true });
    });
    on('lesson', (e) => {
      this.stuck = 0;
      if (e.finished) this.say(w.s.wishes.quick ? 'skipped' : 'lessonsDone', {}, undefined, { soon: true });
    });
  }
  // A village that believes in you, with something on fire.
  fire() {
    const s = this.w.s,
      b = s.buildings.find((o) => o.burn > 0 && s.villages.some((v) => v.id === o.vid && v.faithful));
    return b && { v: s.villages.find((v) => v.id === b.vid), way: { at: { x: b.x, z: b.z } } };
  }
  // Is something bad happening to people who believe in you? Then nobody says it's all going well.
  get trouble() {
    return !!this.fire() || this.w.s.t - (this.ateAt ?? -1e9) < 60;
  }
  notice() {
    const w = this.w,
      s = w.s,
      q = s.wishes,
      c = s.creature,
      n = this.count(),
      was = this.snap,
      h = this.heard;
    this.snap = n;
    if (n.eaten > was.eaten) this.ateAt = s.t;
    for (const k of ['thrown', 'eaten', 'praise', 'scold'])
      if (n[k] > was[k] && !this.say(k, {}, undefined, { soon: k === 'eaten' }) && k === 'eaten' && c)
        this.say('ate', {}, TROUBLE_TALK.ate, { soon: true, again: 60, way: { at: { x: c.x, z: c.z } } });
    const fire = this.fire();
    if (fire)
      this.say('burning', { v: fire.v.name }, TROUBLE_TALK.burning, {
        soon: true,
        now: true,
        again: 90,
        way: fire.way,
      });
    const shrinkable = () => {
      if (
        this.ui.small.ready &&
        !s.tiny.been &&
        met(s, 'small') &&
        (s.won || h.spire !== undefined || s.isle === 'own')
      )
        this.say('small', {}, undefined, { soon: true });
    };
    if (s.isle === 'own') {
      shrinkable();
      if (Object.keys(s.own.met).length) this.say('wildling');
      if (s.own.deco.length > 2) this.say('puzzling');
      return;
    }
    if (q.lesson < LESSONS.length && !s.won) {
      const id = LESSONS[q.lesson].id;
      if (q.quick && id !== 'egg') return;
      if (id !== 'look') this.say(id, {}, undefined, { soon: true });
      this.stuck += 0.5;
      if (this.stuck > 40) this.say(`stuck_${id}`);
      return;
    }
    if (this.ui.home.ready && h.home === undefined && !s.tussle && met(s, 'spire')) this.say('spire');
    shrinkable();
    if (s.tiny.been && !s.tune.length && h.smallBack !== undefined && s.t - h.smallBack > 60) this.say('tune');
    const ball = theBall(w);
    if (ball?.mode === 'rest' && !record(w).thrown && met(s, 'ball')) this.say('ball');
    const held = w.hand.hold && w.get(w.hand.hold);
    if (held?.kind === 'rock' && w.h(w.hand.x, w.hand.z) < 1.4 && !record(w).skips)
      this.say('skiphint', {}, undefined, { soon: true });
    if (h.whelk === undefined && met(s, 'whelks') && s.things.some((t) => t.kind === 'whelk' && !t.gone))
      this.say('whelk');
    if (h.canbuild === undefined && h.build === undefined && met(s, 'build')) {
      const v = s.villages.find((o) => canBuild(w, o));
      if (v) this.say('canbuild', { v: v.name }, undefined, { way: { village: v.id } });
    }
    const again = 420;
    if (s.god.wonder < 14 && s.stats.casts > 2) this.say('wonder', {}, undefined, { again });
    if (c?.hunger > 0.85) this.say('hungry', {}, undefined, { again });
    const thin = s.villages.find((v) => v.pop && v.food < 3 && v.faithful);
    if (thin) this.say('famine', { v: thin.name }, undefined, { again });
    const lit = s.buildings.find((b) => b.burn > 0);
    if (lit) {
      const v = s.villages.find((o) => o.id === lit.vid && !o.faithful);
      if (v) this.say('fire', { v: v.name }, undefined, { again });
    }
    if (c && c.anim !== 'sleep' && s.tiny.been && !s.tiny.slept && h.smallBack !== undefined && s.t - h.smallBack > 150)
      this.say('hum');
    if (c?.anim === 'sleep' && s.tiny.been && !s.tiny.slept && h.smallBack !== undefined && met(s, 'dream'))
      this.say('asleep', {}, undefined, { again: 900 });
    if (!c) return;
    const g = s.god.align,
      a = c.align,
      D = s.spots.door,
      F = this.g.controls.cam.focus;
    if (D && !D.open && Math.hypot(F.x - D.x, F.z - D.z) < 16 && this.g.controls.cam.dist < 60)
      this.say(`door_${s.isle}`, {}, DOOR_TALK[s.isle]);
    if (D?.open && !Object.keys(s.knots).length && s.t - (D.at || 0) > 40)
      this.say('knots', {}, undefined, { way: { at: { x: D.x, z: D.z } } });
    if (D?.open && ravelOpen(s) && !s.ravel.n) this.say('ravel');
    if (pacing(s)) return; // small talk can wait while there are still new things to meet
    if (c.anim === 'sleep' || c.plan?.id === 'sleep') this.say('sleep');
    if (w.night > 0.5 && s.isle !== 'gloam') this.say('night');
    if (a > 0.45) this.say('kindly');
    if (a < -0.45) this.say('wicked');
    if (g > 0.5) this.say('yougold');
    if (g < -0.5) this.say('youdark');
    if (g > 0.35 && a < -0.25) this.say('oddpair');
    if (g < -0.35 && a > 0.25) this.say('oddpair2');
  }

  // The old door, or one of its stones, has been clicked.
  door(p) {
    const D = this.w.s.spots.door,
      N = this.w.s.creature?.name || 'your creature';
    if (D.open) return p ? undefined : this.ui.knots.enter();
    if (!p || p.lit) {
      if (!this.say(`door_${this.w.s.isle}`, {}, DOOR_TALK[this.w.s.isle], { soon: true }) && this.level !== 'off')
        this.answer('p', `“${DOORS[this.w.s.isle].rhyme}”`);
      return;
    }
    if (this.level !== 'off') {
      const [who, text] = HINTS[p.want];
      this.answer(who, text.replaceAll('{n}', N));
    }
  }

  // ---- asking them -----------------------------------------------------------------------------
  // The most useful thing each can say right now. Posset gives the gentle way, Urk the quick one.
  advice(who) {
    const w = this.w,
      s = w.s,
      c = s.creature,
      k = s.god.skills,
      p = who === 'p',
      out = [],
      q = s.wishes,
      N = c?.name || 'your creature',
      line = (l) => l.find((x) => x[0] === who)?.slice(2);
    const say = (t, way) => t && out.push({ text: t.replaceAll('{n}', N), way });
    const fire = this.fire();
    if (fire) say(line(TROUBLE_TALK.burning).replace('{v}', fire.v.name), fire.way);
    if (c && s.t - (this.ateAt ?? -1e9) < 60) say(line(TROUBLE_TALK.ate), { at: { x: c.x, z: c.z } });
    if (out.length) return out; // first things first
    // With a letter on the card, that's what they're being asked about.
    const O = s.post?.open;
    if (O?.read && this.ui.post.up && LETTERS[O.id].isle === s.isle)
      say(line(LETTER_TALK[O.id][O.v === 'wicked' ? 1 : 0]));
    if (s.isle === 'own') {
      const b = this.ui.shaper.nearest();
      if (b)
        say(
          p
            ? `“${WILD[b.id].clue}” I think it wants ${WILD[b.id].like.find((_, i) => !w.best?.[b.id]?.ok?.[i]) || 'a little time'}.`
            : 'Stop fussing and dig a big hole. Something will like it. Something always likes a hole.',
        );
      say(
        p
          ? 'The field guide has everybody’s clue in it. If one is too hard, ask me about it there.'
          : 'Press L to put the tools away, and L to get them back. You can still set fire to things. I checked.',
      );
      return out;
    }
    if (q.lesson < LESSONS.length && !s.won) {
      const id = LESSONS[q.lesson].id;
      say(line(TALK[`stuck_${id}`]));
      say(line(TALK[id] || TALK.hello));
      return out;
    }
    const R = rivalHere(w);
    if (R && !R.done) say(line(RIVAL_TALK[R.id]));
    if (awake(s.titan)) {
      say(line(TITAN_TALK[s.titan.id]));
      say(
        p
          ? TITANS[s.titan.id].hint
          : `Throw things at ${TITANS[s.titan.id].name}. Rocks count. {n} can wrestle it too.`,
      );
    }
    const v = s.villages.find((o) => !o.faithful && o.pop);
    const id = this.ui.story;
    if (TALE_TALK[id]) say(line(TALE_TALK[id]));
    if (c?.hunger > 0.75)
      say(p ? '{n} is hungry. Set some food down by its feet.' : 'Feed {n} before it feeds itself.');
    if (v) {
      const top = Object.entries(v.seen || {}).sort((a, b) => b[1] - a[1])[0],
        want = { food: 'food', wood: 'wood', rain: 'rain', wonder: 'a miracle' }[v.want],
        far = !w.canTouch(v.x, v.z),
        left = Math.max(1, Math.ceil(needed(v) - belief(v)));
      if (far)
        say(
          p
            ? `${v.name} is out of your reach. Point there, press C, and {n} will bring your power along.`
            : `You can’t touch ${v.name} from here. Send {n}. Everybody notices {n}.`,
        );
      if (want && p)
        say(`${v.name} is asking for ${want}. Giving people what they ask for counts for more than anything else.`);
      if (top?.[1] > 3)
        say(
          p
            ? `${v.name} has seen that trick ${top[1]} times. Try something new, and they’ll sit up again.`
            : `They’re bored. You did the same thing ${top[1]} times. I’m bored too.`,
        );
      if (!p)
        say(
          k.lightning || k.fireball
            ? `Drop a ${k.fireball ? 'Fireball' : 'Lightning bolt'} just outside ${v.name}. Nobody ignores that.`
            : `Pick up a rock and throw it near ${v.name}. NEAR. That’s all it takes.`,
        );
      if (p && c)
        say('Praise {n} when it dances or helps. A creature that’s good with people wins villages all by itself.');
      if (!p && c) say('Get {n} to roar at them. It’s free, and it works on nearly everybody.');
      say(
        p
          ? `Only ${left} more belief and ${v.name} is yours.`
          : `${left} to go in ${v.name}. Love or fear, the bar doesn’t care which.`,
      );
    }
    if (!v) for (const [k, x, way] of this.ideas()) say(fill(line(IDEAS[k]), x), way);
    const stone = s.glyphs?.find((g) => !g.found);
    if (stone)
      say(
        p
          ? `There’s still a carved stone on this island that would teach you ${MIRACLES[stone.m].name}.`
          : 'There’s a carved stone you haven’t clicked. Free power, just sitting there in the grass.',
        { at: { x: stone.x, z: stone.z } },
      );
    const D = s.spots.door;
    if (D && !D.open && D.spots.some((o) => o.lit)) {
      const o = D.spots.find((q) => !q.lit);
      if (HINTS[o.want][0] === who) say(HINTS[o.want][1]);
    } else if (D && !D.open && p)
      say(`There’s an old stone door on this island. ${DOORS[s.isle].rhyme}`, { at: { x: D.x, z: D.z } });
    if (s.things.some((t) => t.kind === 'whelk' && !t.gone))
      say(
        p
          ? 'There’s a whelk on the beach with a miracle corked up in it. Press “Show me”, above the miracles.'
          : 'Something’s washed up on the beach. Go and get it before I do.',
      );
    if (s.shelf?.length)
      say(
        p
          ? 'There’s a whelk on your shelf, if things get difficult.'
          : 'You’ve got a whelk just sitting there. What are you saving it for?',
      );
    if (s.god.wonder < 25)
      say(
        p
          ? 'Rest a little. Your Wonder is low, and it fills by itself.'
          : 'You’re out of Wonder. Throwing things is free.',
      );
    if (!v && s.won && this.ui.panels.unsailed)
      say(
        p
          ? 'There are more islands! Press T for the sea chart.'
          : 'You’ve won this one. Press T. Go and bother somebody new.',
      );
    if (c && c.size < 3)
      say(
        p ? '{n} grows when it eats well and sleeps well. Like anybody.' : 'Bigger is better. Keep {n} fed and busy.',
      );
    return out;
  }
  // Things to do on an island that's already yours: [which line, what goes in it, where it is].
  ideas() {
    const w = this.w,
      s = w.s,
      c = s.creature,
      from = this.g.controls.cam.focus,
      way = (k) => wayTo(w, k, from),
      out = [],
      D = s.spots.door,
      add = (k, x, to) => to && out.push([k, x, to]);
    if (D?.open && !(s.isle === 'own')) {
      const at = { at: { x: D.x, z: D.z } };
      if (way('knots')?.at) add(ownOpen(s) ? 'knotMore' : 'knot', {}, at);
      if (ravelOpen(s) && s.ravel?.n) add('ravel', { f: s.ravel.n }, at);
    }
    const v = s.villages.find((o) => canBuild(w, o)),
      b = v && Object.keys(TOWN).find((k) => !whyNot(w, v, k));
    if (b) add('town', { v: v.name, b: TOWN[b].name.toLowerCase(), t: TOWN[b].text }, { village: v.id });
    const t = (s.spots.trials || []).find((o) => !(s.medals?.[o.id]?.medal >= 2));
    if (t) add('trial', { t: TRIALS[t.id].name }, { at: { x: t.x, z: t.z } });
    if (ownOpen(s) && Object.keys(s.own?.met || {}).length < WILD_IDS.length)
      add('own', { o: s.own?.name || ISLES.own.name }, { isle: 'own' });
    if (c && this.ui.small.ready) {
      const k = ASK_IDS.find((id) => !s.tiny.asks?.[id]);
      add('small', {}, { small: true });
      if (winksAll(s) < 40) add('dream', {}, { at: { x: c.x, z: c.z } });
      if (k) add('pics', { k: ASKS[k].name, h: ASKS[k].hint }, { small: true });
    }
    if (c && Math.abs(c.align) > 0.3) add(c.align > 0 ? 'turnBad' : 'turnGood', {}, { mind: 'learned' });
    if (way('shells')?.at) add('shells', {}, way('shells'));
    if (
      c &&
      s.bag?.some((id) => !Object.values(c.wear || {}).includes(id)) &&
      !Object.values(c.wear || {}).some(Boolean)
    )
      add('wardrobe', {}, { mind: 'wardrobe' });
    return out;
  }
  // `asked` is the Ideas button, which wants an answer. A click on one of them might only mean "go on".
  poke(who, asked = false) {
    if (!asked && this.now && this.now.key !== 'answer' && this.now.lines[this.now.i]?.who === who) return this.line(); // a click on whoever is talking moves things along
    const list = this.advice(who),
      idle = this.trouble ? [] : POKE.idle.filter((l) => l[0] === who).map((l) => ({ text: l.slice(2) })),
      said = (this.lately ||= { p: [], u: [] })[who],
      fresh = [...list, ...idle].find((o) => !said.includes(o.text)) || list[0] || idle[0];
    said.push(fresh.text);
    while (said.length > Math.max(3, list.length)) said.shift();
    this.answer(who, fresh.text, fresh.way);
  }

  // ---- being picked up and thrown --------------------------------------------------------------
  hook() {
    for (const k of ['p', 'u']) {
      const el = $(`#h${k}`),
        a = this.at[k];
      let from = null,
        trail = [];
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.setPointerCapture(e.pointerId);
        from = { x: e.clientX, y: e.clientY };
        trail = [[performance.now(), e.clientX, e.clientY]];
      });
      el.addEventListener('pointermove', (e) => {
        if (!from) return;
        trail.push([performance.now(), e.clientX, e.clientY]);
        if (trail.length > 8) trail.shift();
        if (a.held || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 9) {
          a.held = true;
          a.hx = e.clientX;
          a.hy = innerHeight - e.clientY;
        }
      });
      const up = () => {
        if (!from) return;
        from = null;
        if (!a.held) {
          this.g.wake();
          return this.poke(k);
        }
        a.held = false;
        const now = performance.now(),
          old = trail.find((t) => now - t[0] < 120) || trail.at(-1),
          end = trail.at(-1),
          dt = Math.max(0.016, (end[0] - old[0]) / 1000);
        a.vx = (end[1] - old[1]) / dt;
        a.vy = -(end[2] - old[2]) / dt;
        if (now - end[0] > 90) a.vx = a.vy = 0;
        a.fly = true;
        if (Math.hypot(a.vx, a.vy) > 700) this.fling(k);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          this.poke(k);
        }
      });
    }
    $('#says').onclick = (e) => {
      if (!this.now) return;
      if (e.target.id !== 'sayshow') return this.line();
      const { way, key } = this.now;
      this.next();
      this.ui.panels.go(way, key === 'answer' && way.at ? '' : key);
    };
  }
  fling(k) {
    const a = this.at[k],
      f = Math.min(1, 2600 / Math.hypot(a.vx, a.vy));
    a.vx *= f;
    a.vy = a.vy * f + 260;
    a.spin = (a.vx < 0 ? 1 : -1) * 11;
    a.off = true;
    const lines = POKE.fling.filter((l) => l[0] === k);
    this.answer(k, lines[this.pokes++ % lines.length].slice(2));
    this.now.left = 1.6;
    this.queue = this.queue.filter((q) => useful(q.key));
  }

  update(dt) {
    const w = this.w,
      shown =
        this.g.playing &&
        !this.g.paused &&
        !this.ui.small.on &&
        !document.body.classList.contains('finale') &&
        this.level !== 'off' &&
        !!this.view,
      box = $('#helpers');
    if (box) box.hidden = !shown;
    if (!shown) return;
    const trial = !!w.s.trial;
    if ((this.look -= dt) < 0) {
      this.look = 0.5;
      if (!trial) this.notice();
    }
    if (this.now) {
      if (trial && this.now.key !== 'trial') this.next();
      else if ((this.now.left -= dt) < 0) this.line();
    } else if ((this.rest -= dt) < 0 && !trial && !this.g.controls.casting) {
      this.queue = this.queue.filter((q) => this.timely(q));
      const ring = w.s.tussle && this.queue.findIndex((q) => RINGSIDE.has(q.key)),
        calm = this.trouble ? this.queue.findIndex((q) => useful(q.key)) : 0, // no chatting while somebody's house burns
        at = w.s.tussle ? ring : calm,
        q = at < 0 ? undefined : this.queue.splice(at, 1)[0]; // ringside, only the fight matters
      if (q) {
        this.heard[q.key] = Math.round(w.s.t);
        this.now = { ...q, i: -1 };
        const tale = q.key.startsWith('tale_') && q.key.slice(5);
        if (tale && w.s.wishes.open[tale]) this.ui.suggest(tale);
        this.line();
      } // the wish they're talking about comes up on the panel, unless the player is in the middle of another
    }
    const ring =
        innerWidth < 1100 && document.body.classList.contains('tussling')
          ? innerHeight - $('#tussle').getBoundingClientRect().top
          : 0,
      low = ring ? ring + 6 : innerWidth < 1340 ? 128 : 26, // clear of the fight bar
      size = innerHeight < 720 ? 58 : 66;
    for (const [i, k] of ['p', 'u'].entries()) {
      const a = this.at[k],
        hx = 58 + i * size * 1.62,
        hy = low;
      a.size = size;
      a.talk = this.now?.lines[this.now.i]?.who === k;
      a.home = [hx, hy];
      if (a.gone > 0) {
        if ((a.gone -= dt) <= 0) {
          Object.assign(a, { gone: 0, x: -size * 2, y: hy, vx: 0, vy: 0, spin: 0, roll: 0, fly: false, off: false });
          const l = POKE.back.filter((x) => x[0] === k);
          if (this.level === 'all' && !this.now) this.answer(k, l[this.pokes % l.length].slice(2));
        }
        continue;
      }
      if (a.held) {
        a.x += (a.hx - a.x) * Math.min(1, dt * 24);
        a.y += (a.hy - size * 0.6 - a.y) * Math.min(1, dt * 24);
        a.roll = clamp((a.hx - a.x) * -0.02, -0.7, 0.7);
      } else if (a.fly) {
        a.vy -= 1900 * dt;
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.roll = (a.roll || 0) + (a.spin || 0) * dt;
        if (a.off) {
          if (a.x < -size * 2 || a.x > innerWidth + size * 2 || a.y < -size * 2) {
            a.gone = 45;
            a.fly = false;
          }
        } else if (a.y < hy) {
          a.y = hy;
          if (Math.abs(a.vy) > 160) {
            a.vy *= -0.42;
            a.vx *= 0.6;
          } else a.fly = false;
          a.roll *= 0.5;
        }
      } else {
        const d = hx - a.x;
        a.x += clamp(d * 4, -260, 260) * dt;
        a.y +=
          (hy + (Math.abs(d) > 4 ? Math.abs(Math.sin(performance.now() / 90)) * 5 : 0) - a.y) * Math.min(1, dt * 12);
        a.roll = (a.roll || 0) * Math.exp(-dt * 8);
      }
      const el = $(`#h${k}`);
      el.style.transform = `translate(${a.x - size * 0.62}px, ${innerHeight - a.y - size * 1.42}px)`;
      el.style.width = `${size * 1.24}px`;
      el.style.height = `${size * 1.5}px`;
    }
    const b = $('#says');
    if (!b.hidden) {
      const up = ring && innerWidth < 800;
      b.style.top = up && !tight() ? '64px' : '';
      b.style.bottom = tight() ? '' : up ? 'auto' : `${low + size * 1.62}px`; // on a phone the style sheet says where
      b.classList.toggle('loose', !!up);
      b.style.setProperty('--tail', `${clamp(this.at[this.now?.lines[this.now.i]?.who || 'p'].x - 14, 22, 260)}px`);
    }
  }
  draw(dt) {
    if ($('#helpers')?.hidden !== false || !this.view || tight()) return;
    const w = this.w,
      m = this.g.controls.mouse;
    this.view.render(
      this.g.renderer,
      dt,
      this.at,
      { x: m?.x ?? innerWidth / 2, y: m?.y ?? innerHeight / 2 },
      { align: w.s.god.align, night: w.night || 0 },
    );
  }
}
