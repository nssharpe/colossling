// What the screens, keys and words do. One test for each mistake found reviewing the interface.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { play, save, open, el } from './lib/page.js';
import { two } from './lib/cloudlab.js';
import * as store from '../js/store.js';
import { startAt } from '../tools/pace.mjs';
import { World } from '../js/sim/world.js';
import { IDEAS } from '../js/talk.js';
import { met, roomy, startPace } from '../js/pace.js';
import { wayTo, takeTo } from '../js/ways.js';
import { tally, extras } from '../js/sim/tally.js';
import { canSail } from '../js/sim/voyage.js';
import { tidy } from '../js/prefs.js';
import { LESSONS } from '../js/sim/wishes.js';
import { KNOTS } from '../js/sim/knots.js';
import { stopWith, knackText } from '../js/panels.js';
import { PERILS } from '../js/sim/perils.js';
import { News, Habits, stay } from '../js/news.js';
import { startTussle, strawFoe } from '../js/sim/tussle.js';
import { openLetter, putBack } from '../js/sim/letters.js';
import { withLetter } from './lib/answer.js';

// A tussle with the straw one, at the moment when a call has to be made.
function fight(w) {
  startTussle(w, strawFoe(w), 'straw');
  for (let i = 0; i < 400 && w.s.tussle.st !== 'tell'; i++) w.step(0.05);
  assert.equal(w.s.tussle.st, 'tell');
  return w.s.tussle;
}
const { controlsHtml } = await import('../js/ui.js'); // after the pretend page is there

test('number keys make the call in a tussle on the Unmade Isle, and don’t change the tool', () => {
  const w = startAt('own', 'brambuck'),
    { ui, key } = play(w);
  ui.shaper.enter();
  const T = fight(w);
  key('Digit2');
  assert.equal(T.last?.call ?? T.call, 'brace');
  assert.equal(ui.shaper.tool, 'hand');
});
test('a building tool left in hand on the Unmade Isle stays out of a tussle', () => {
  const w = startAt('own', 'brambuck'),
    { ui, key } = play(w);
  ui.shaper.enter();
  ui.shaper.tool = 'raise';
  assert.equal(ui.shaper.working, true);
  fight(w);
  assert.equal(ui.shaper.working, false, 'nothing is shaped while they fight');
  key('KeyL');
  assert.equal(ui.shaper.on, true, 'and the tools aren’t put away by a stray key');
});
test('Space and Enter press the button the keyboard is on, everywhere', () => {
  const w = open(save('v1-won')),
    { ui, c, key, g } = play(w),
    b = el('button');
  assert.equal(key('Space', ' ', b).stopped, false, 'the browser presses it');
  assert.equal(c.casting, false, 'and no miracle is started');
  key('Space');
  assert.equal(c.casting, true, 'with no button in the way, Space draws');
  c.setCasting(false);
  w.small = { hop: false, near: null };
  ui.small.on = true;
  assert.equal(key('Space', ' ', b).stopped, false);
  assert.equal(w.small.hop, false, 'no hop');
  key('Space');
  assert.equal(w.small.hop, true);
  ui.small.on = false;
  ui.dream.on = g.paused = true;
  ui.dream.D = { me: { hop: false }, done: false, near: false };
  assert.equal(key('Space', ' ', b).stopped, false);
  assert.equal(ui.dream.D.me.hop, false);
  assert.equal(key('Tab', 'Tab').stopped, false, 'Tab still goes from button to button in a dream');
  ui.dream.on = g.paused = false;
  ui.home.on = ui.home.thumb.on = true;
  let played = 0;
  ui.home.thumb.act = () => played++;
  key('Space', ' ', b);
  assert.equal(played, 0);
  key('Space');
  assert.equal(played, 1);
});
test('a button that was clicked lets go of the keyboard, even in a dream or the Spire', () => {
  const { ui, g } = play(open(save('v1-won'))),
    b = el('button'),
    click = (detail) => {
      b.focus();
      for (const f of ui.root.ears.click) f({ detail, target: { closest: () => b } });
      return document.activeElement === b;
    };
  document.querySelector('#screen').hidden = true;
  g.paused = true;
  assert.equal(click(1), false, 'or the next Space would press it again');
  assert.equal(click(0), true, 'pressed with the keyboard, it keeps its place');
  document.querySelector('#screen').hidden = false;
  assert.equal(click(1), true, 'a card keeps it too');
});
test('letter keys go by what’s printed on them, and the walking keys by where they are', () => {
  const w = open(save('v1-won')),
    { ui, key } = play(w);
  let minds = 0;
  ui.toggleMind = () => minds++;
  key('KeyM', ',');
  assert.equal(minds, 0, 'French: the comma isn’t M');
  key('Semicolon', 'm');
  assert.equal(minds, 1, 'French: M is');
  key('KeyM', 'ь');
  assert.equal(minds, 2, 'Russian: no M printed, so its place counts');
  key('KeyM', undefined);
  assert.equal(minds, 3);
  const own = startAt('own', 'brambuck'),
    q = play(own);
  q.ui.shaper.enter();
  let undone = 0;
  q.ui.shaper.back = () => undone++;
  q.key('KeyY', 'z');
  assert.equal(undone, 1, 'German: Z is where Y would be');
  q.key('KeyW', 'z');
  assert.equal(undone, 1, 'French: the key printed Z is the one for forward');
  q.key('KeyZ', 'w');
  assert.equal(undone, 2, 'so the one below does it');
  const was = q.ui.shaper.ry;
  q.key('KeyM', ',');
  assert.notEqual(q.ui.shaper.ry, was, 'French: comma turns what you’re building');
});
const $ = (q) => document.querySelector(q);

test('a village’s card stays the same button while its belief creeps up', () => {
  const w = open(save('v1-won')),
    { ui } = play(w),
    v = w.s.villages[0],
    box = $('#villages');
  let made = 0;
  Object.defineProperty(box, 'innerHTML', { set: () => made++, get: () => '', configurable: true });
  box.replaceChildren = () => made++;
  ui.hud(true);
  assert.equal(made, 1);
  v.love = 20.04;
  ui.hud(true);
  v.love = 20.31;
  v.fear = 3.2;
  ui.hud(true);
  assert.equal(made, 1, 'a click or the keyboard’s place would be lost if it were made again');
  w.s.villages.pop();
  ui.hud(true);
  assert.equal(made, 2);
});
test('Posset says a village can build something before you’ve found that out for yourself', () => {
  const w = open(save('v1-won')),
    { ui } = play(w),
    H = ui.helpers,
    v = w.s.villages[0],
    said = () => H.queue.map((q) => q.key);
  w.s.buildings = w.s.buildings.filter((b) => b.kind === 'house' || b.kind === 'store');
  w.s.heard = {};
  H.snap = H.count();
  for (const o of w.s.villages) o.wood = 0;
  H.notice();
  assert.ok(!said().includes('canbuild'), 'nothing they could afford');
  Object.assign(v, { faithful: true, pop: 20, wood: 30 });
  H.notice();
  assert.ok(said().includes('canbuild'));
  assert.match(JSON.stringify(H.queue.find((q) => q.key === 'canbuild')), new RegExp(`${v.name}.*name at the top`));
});
// Press a button on whatever card is up.
const press = (data) =>
  $('#screen').onclick({ target: { closest: () => ({ dataset: data, matches: () => false }), matches: () => false } });

test('deleting a game does nothing until the new one begins', () => {
  const { ui, g } = play(open(save('v1-won')));
  store.openSlot(0);
  store.writeSlot(0, g.world.save());
  const was = store.stamp(0),
    there = () => store.sync().slots[0];
  let asked = null;
  g.start = (...a) => (asked = a);
  ui.confirmClear(0);
  assert.match($('#screen').innerHTML, /Delete .*game\?/);
  press({ a: 'yes' });
  assert.match($('#screen').innerHTML, /Choose an egg/);
  assert.ok(there(), 'still there while an egg is picked');
  press({ a: 'back' });
  assert.ok(there(), 'and after changing your mind');
  ui.confirmClear(0);
  press({ a: 'yes' });
  press({ a: 'go' });
  assert.equal(asked[3], was, 'the new game is told which save it may replace');
  assert.equal(store.changed(0, was), false);
  assert.equal(store.changed(0, 0), true, 'nobody agreed to lose this one');
  store.writeSlot(0, g.world.save());
  assert.equal(store.changed(0, was), true, 'played on since in another window: leave it alone');
});
test('a deleted game can still be found among the older saves of a signed-in player', async () => {
  const { a, S } = await two();
  await a.load(0);
  await a.play('OLD');
  const agreed = a.store.stamp(0);
  assert.equal(await a.begin(0, 'NEW'), 'taken', 'not without being told to');
  await a.begin(0, 'NEW', agreed);
  assert.equal(a.has(), 'NEW');
  await a.load(0);
  for (let i = 0; i < 9; i++) await a.play(`later${i}`);
  assert.ok((await S.marks()).includes('OLD'));
});
test('Esc goes back one step from every screen before the game, even from a box you’re typing in', () => {
  const { ui, g, key } = play(open(save('v1-won')));
  g.playing = false;
  store.openSlot(0);
  store.writeSlot(0, g.world.save());
  const html = () => $('#screen').innerHTML,
    box = el('input');
  ui.title();
  key('Escape');
  assert.match(html(), /card title/, 'nothing behind the title');
  for (const open of [() => ui.pickEgg(1), () => ui.confirmClear(0), () => ui.account.signIn()]) {
    open();
    assert.doesNotMatch(html(), /card title/);
    key('Escape', 'Escape', box);
    assert.match(html(), /card title/);
  }
});
test('there’s no way back out of a form while its answer is on the way', async () => {
  const { ui, g, key } = play(open(save('v1-won')));
  g.playing = false;
  globalThis.FormData = class extends Map {
    constructor() {
      super();
    }
  };
  let done, here;
  const s = ui.account.form('<h1>Sign in</h1>', {
      say: 'Sign in',
      act: (d, still) => {
        here = still;
        return new Promise((ok, no) => (done = no));
      },
    }),
    f = s.querySelector('form'),
    back = () => f.onclick({ target: { closest: (q) => /back/.test(q), matches: () => false } });
  const sent = f.onsubmit({ preventDefault() {} });
  back();
  key('Escape');
  assert.match(s.innerHTML, /Sign in/, 'still there');
  assert.equal(here(), true);
  g.playing = true;
  assert.equal(here(), false, 'a game is being played, so its saves must stay where they are');
  g.playing = false;
  done(new Error('offline'));
  await sent;
  back();
  assert.match(s.innerHTML, /card title/, 'and afterward there is');
});
test('news waits for room instead of pushing out what’s being read, and stays long enough to read', () => {
  const n = new News(),
    says = () => n.up.map((o) => o.text).join(' ');
  for (const t of ['one', 'two', 'three', 'four', 'five']) n.add(t);
  n.tick(0.1, 3);
  assert.equal(says(), 'one two three');
  n.tick(3.9, 3);
  assert.equal(says(), 'one two three');
  n.tick(0.5, 3);
  assert.equal(says(), 'four five');
  const long =
    'A wish from Cocklebay: somebody has to carry the pie home before it goes cold, and it isn’t going to be me.';
  assert.ok(stay(long) > 10, `${stay(long)} seconds for ${long.length} letters`);
});
test('danger and decisions go first, and an answer to what you just did is never late', () => {
  const n = new News(),
    says = () => n.up.map((o) => o.text).join(' ');
  n.add('a baby');
  n.add('a boat');
  n.tick(0.1, 1);
  n.add('The sea is going out!', 'bad', 'first');
  n.tick(0.1, 1);
  assert.equal(says(), 'The sea is going out!');
  n.add('Too heavy.', 'plain', 'reply');
  n.tick(0.1, 1);
  assert.equal(says(), 'The sea is going out!', 'an answer doesn’t cover up a warning nobody has had time to read');
  n.tick(3, 1);
  n.tick(0.1, 1);
  assert.ok(!n.next.some((o) => o.text === 'Too heavy.'), 'and is dropped once it’s late');
  for (let i = 0; i < 40; i++) n.tick(0.5, 1);
  assert.equal(says(), '', 'old news isn’t dragged out afterward');
  assert.equal(n.log.length, 3, 'everything but the answer can be looked up');
});
test('a creature doing what it always does doesn’t fill the screen', () => {
  const H = new Habits(),
    acts = ['dance', 'water', 'plant', 'play', 'heal', 'fetch', 'comfort'];
  let early = 0,
    late = 0;
  for (let t = 0; t < 600; t += 5) early += H.worth(acts[(t / 5) % 7], 1, t, 0);
  for (let t = 600; t < 1200; t += 5) late += H.worth(acts[(t / 5) % 7], 1, t, 30);
  assert.ok(early >= 8 && early <= 12, `${early} in ten minutes at first`);
  assert.ok(late <= 2, `${late} in ten minutes once the player knows`);
  assert.equal(H.worth('eat', -1, 1200, 30), true, 'bad behavior still gets a mention');
  assert.equal(H.worth('eat', -1, 1205, 30), false, 'though not twice in a row');
});
test('the weather warning says what would stop it, even before you’ve learned it', () => {
  assert.equal(stopWith(PERILS.tide, { frost: true }), 'Frost near the shore would stop it.');
  assert.match(stopWith(PERILS.tide, {}), /^Frost would stop it, but you haven’t learned that yet/);
  assert.match(stopWith(PERILS.eruption, {}), /^Rain or Frost would stop it, but you haven’t learned either one yet/);
});
test('news isn’t used up behind a card or during a fight, and can be looked up in the journal', () => {
  const w = open(save('v1-won')),
    { ui } = play(w),
    scr = $('#screen');
  scr.hidden = true;
  ui.toast('A boat <b>has</b> landed.');
  ui.tickNews(0.1);
  const left = ui.news.up[0].left;
  scr.hidden = false;
  for (let i = 0; i < 50; i++) ui.tickNews(0.5);
  assert.equal(ui.news.up[0].left, left);
  scr.hidden = true;
  w.s.tussle = { st: 'tell' };
  ui.toast('A baby!');
  for (let i = 0; i < 100; i++) ui.tickNews(0.5);
  assert.deepEqual(
    ui.news.next.map((n) => n.text),
    ['A baby!'],
  );
  w.s.tussle = null;
  ui.tickNews(0.1);
  assert.equal(ui.news.up[0].text, 'A baby!');
  assert.match(ui.panels.journal(), /What happened lately.*A baby!.*A boat &lt;b&gt;has&lt;\/b&gt; landed/s);
});
// Two wishes open at once on the first island, with a village still to win.
function wishes() {
  const w = open(save('v1-pim'));
  w.s.wishes.lesson = 99;
  w.s.won = null;
  w.s.wishes.open = { child: { ...(w.s.wishes.open.child || { fid: w.s.folk[0].id }) }, strays: { ids: [] } };
  w.s.villages[1].faithful = false;
  return w;
}
test('a remark doesn’t take your story off the goal card while you’re busy with it', () => {
  const w = wishes(),
    { ui } = play(w);
  ui.enter();
  const first = ui.goal.title;
  assert.equal(ui.story, 'child');
  $('#showme').onclick();
  ui.suggest('strays');
  ui.hud(true);
  assert.equal(ui.goal.title, first);
  assert.equal($('#other').textContent, 'See the new wish');
  w.s.t += 61;
  ui.suggest('strays');
  ui.hud(true);
  assert.notEqual(ui.goal.title, first, 'after a quiet minute it may');
});
test('a letter doesn’t take your wish off the goal card while you’re busy with it, and has its turn afterward', () => {
  const start = () => {
    const w = withLetter('shop', 'kind');
    putBack(w, true);
    w.s.wishes.lesson = 99;
    w.s.wishes.open = { strays: { ids: [] } };
    const { ui } = play(w);
    ui.enter();
    ui.post.listen(w);
    assert.equal(ui.story, 'strays');
    return { w, ui, wish: ui.goal.title };
  };
  let { w, ui, wish } = start();
  $('#showme').onclick(); // busy with it
  openLetter(w, 'shop');
  ui.hud(true);
  assert.equal(ui.goal.title, wish);
  assert.equal($('#turnover').hidden, false);
  assert.equal($('#turnover').textContent, 'See the letter');
  $('#turnover').onclick();
  assert.match(ui.goal.title, /^A letter from/, 'unless you ask');
  $('#turnover').onclick();
  assert.equal(ui.goal.title, wish);

  ({ w, ui, wish } = start());
  $('#showme').onclick();
  openLetter(w, 'shop');
  ui.hud(true);
  assert.equal(ui.goal.title, wish);
  w.s.t += 61;
  ui.hud(true);
  assert.match(ui.goal.title, /^A letter from/, 'after a quiet minute it’s the letter’s turn');

  ({ w, ui, wish } = start());
  ui.busy = undefined; // not doing anything about it
  openLetter(w, 'shop');
  ui.hud(true);
  assert.match(ui.goal.title, /^A letter from/);
});
test('how to win a village can be looked up while a wish is on the card', () => {
  const w = wishes(),
    { ui } = play(w);
  ui.enter();
  assert.match($('#main').textContent, /Main goal: win over .*How\?/);
  $('#main').onclick();
  assert.match(ui.goal.title, /^Win over/);
  assert.match(ui.goal.text, /reaches/);
  ui.hud(true);
  assert.match(ui.goal.title, /^Win over/, 'and it stays there');
  assert.equal($('#other').textContent, 'See 2 wishes');
  $('#other').onclick();
  assert.equal(ui.story, 'child');
});
test('the goal card doesn’t change under the pointer', () => {
  const w = wishes(),
    { ui } = play(w);
  ui.enter();
  const first = ui.goal.title;
  let over = true;
  ui.pointed = () => over;
  delete w.s.wishes.open.child;
  ui.hud(true);
  assert.equal(ui.goal.title, first);
  over = false;
  ui.hud(true);
  assert.notEqual(ui.goal.title, first);
});
test('on a won island, the goal card says what a Knot is for', () => {
  const w = open(save('v1-won')),
    { ui } = play(w);
  w.s.wishes.open = {};
  w.s.spots.door.open = true;
  ui.enter();
  assert.match(ui.goal.text, /tied down under the sea.*One Knot would let it up/);
  w.s.knots[Object.keys(KNOTS)[0]] = { t: 1 };
  w.s.own ||= { name: 'Somewhere' };
  ui.hud(true);
  assert.match(ui.goal.text, /something new to build with/);
});
test('every unfinished line of the progress list leads somewhere', () => {
  for (const name of ['v1-pim', 'v1-won', 'v5-tide', 'v4-snow']) {
    const w = open(save(name));
    for (const p of [...tally(w.s).parts, ...extras(w.s)]) {
      if (p.n >= p.of) continue;
      const way = wayTo(w, p.id);
      if (!way) {
        assert.ok(
          ['rivals', 'stories', 'giants', 'ravel', 'winks', 'gold', 'letters'].includes(p.id),
          `${name}: nowhere to go for ${p.id}`,
        );
        continue;
      }
      if (way.at) assert.ok(Number.isFinite(way.at.x + way.at.z));
      if (way.isle) assert.ok(canSail(w.s, way.isle), `${name}: can’t get to ${way.isle} for ${p.id}`);
    }
  }
});
test('before the first Knot, the sea chart shows that something is down there, and how to let it up', () => {
  const w = open(save('v1-won')),
    { ui } = play(w);
  ui.panels.chart();
  assert.match($('#screen').innerHTML, /It’s tied\./);
  press({ i: 'tied' });
  assert.match($('#isleinfo').innerHTML, /One Knot would let it up/);
  press({ i: 'home' });
  assert.match($('#isleinfo').innerHTML, /Hearthshell/);
});
test('on a won island Posset and Urk have plenty of ideas, each with something to show', () => {
  const w = open(save('v1-won')),
    { ui } = play(w),
    H = ui.helpers;
  w.s.wishes.open = {};
  w.s.spots.door.open = true;
  w.s.villages[0].wood = 50;
  w.s.creature.align = 0.8;
  w.s.bag = ['scarf'];
  w.s.creature.wear = {};
  ui.enter();
  for (const who of ['p', 'u']) {
    const shown = H.advice(who).filter((o) => o.way);
    assert.ok(shown.length >= 9, `${who} has ${shown.length}`);
    for (const o of shown) assert.doesNotMatch(o.text, /\{\w\}|undefined/);
  }
  for (const k of Object.keys(IDEAS)) assert.equal(IDEAS[k].map((l) => l[0]).join(''), 'pu', k);
  for (let i = 0; i < 6 && !H.now?.way; i++) {
    H.now = null;
    H.poke('p');
  }
  assert.equal($('#sayshow').hidden, false);
});
test('nobody says it’s going well while a village that believes in you burns or is eaten', () => {
  const w = open(save('v1-won')),
    { ui } = play(w),
    H = ui.helpers,
    v = w.s.villages[0];
  ui.enter();
  w.s.heard.eaten = 1;
  H.notice();
  H.queue = [];
  const house = w.s.buildings.find((b) => b.vid === v.id && b.kind === 'house');
  house.burn = 0.5;
  H.notice();
  const q = H.queue[0];
  assert.equal(q.key, 'burning');
  assert.match(q.lines[0].text, new RegExp(v.name));
  assert.deepEqual(q.way, { at: { x: house.x, z: house.z } });
  for (let i = 0; i < 12; i++) {
    H.poke('p');
    assert.match(H.now.lines[0].text, /burning/);
    H.now = null;
  }
  house.burn = 0;
  H.queue = [];
  w.s.stats.eaten++;
  H.notice();
  assert.equal(H.queue[0].key, 'ate', 'the second time somebody is eaten counts too');
  H.poke('u');
  assert.match(H.now.lines[0].text, /one less person/);
});
test('a village that doesn’t believe yet says how to win it, instead of listing what it can’t build', () => {
  const w = wishes(),
    { ui } = play(w),
    v = w.s.villages[1];
  Object.assign(v, { want: 'wood', seen: { bounty: 3.4, dance: 5 } });
  const html = ui.panels.unwon(v);
  for (const t of [
    /What they need now:<\/b> Wood/,
    /Granting wishes counts most/,
    /seen Bounty a lot/,
    /A dance wins love/,
  ])
    assert.match(html, t);
  assert.doesNotMatch(html, /undefined|data-b=/);
});
test('winning a village is a moment of its own, and then gets out of the way', () => {
  const w = wishes(),
    { ui } = play(w),
    v = w.s.villages[1],
    m = $('#moment');
  ui.enter();
  v.faithful = true;
  w.s.villages[2].faithful = false;
  $('#screen').hidden = true;
  assert.equal(ui.won(v), true);
  assert.equal(m.hidden, false);
  assert.match(m.innerHTML, /believes in you!.*2 of 3 villages.*Choose what they build/s);
  for (let i = 0; i < 40; i++) ui.tickNews(0.5);
  assert.equal(m.hidden, true);
  w.s.trial = {};
  assert.equal(ui.won(v), false, 'not on top of a challenge');
});
test('the first knack opens by itself, once the player’s hand is free', () => {
  const w = open(save('v1-won')),
    { ui, g, c } = play(w),
    C = w.s.creature;
  let shown = 0;
  ui.panels.knacks = () => {
    shown++;
    w.s.heard.firstknack = 1;
  };
  c.closeUp = () => {};
  Object.assign(C, { choices: [['wrestler', 'spark', 'nightowl']], knacks: [] });
  w.s.wishes.open = {};
  w.s.heard = {};
  ui.enter();
  $('#screen').hidden = true;
  w.hand.hold = 5;
  for (let i = 0; i < 20; i++) ui.tickNews(0.5);
  assert.equal(shown, 0, 'not while something is being carried');
  w.hand.hold = null;
  for (let i = 0; i < 20; i++) ui.tickNews(0.5);
  assert.equal(shown, 1, 'and only the first time');
  assert.equal(g.paused, false);
  assert.match(knackText('wrestler'), /tussles/);
  assert.match(knackText('thickhide'), /[Tt]ussle/);
});
test('after the lessons the main goal comes first, then the wish, and new things arrive one at a time', () => {
  const w = wishes(),
    { ui } = play(w),
    s = w.s;
  s.won = null;
  s.heard = {};
  s.wishes.quick = false;
  s.wishes.open = {};
  s.villages[1].faithful = false;
  for (const k of ['spire', 'small', 'build', 'ball', 'dream', 'percent', 'whelks'])
    assert.equal(met(s, k), true, `${k}: a game from before this has everything`);
  startPace(s);
  ui.enter();
  const id = w.isle.tales[0];
  s.wishes.open = { [id]: { since: s.t, ...(id === 'child' ? { fid: -1 } : {}) } };
  assert.equal(ui.story, 'main');
  ui.goal = null;
  assert.match(ui.goalNow().title, /^Win over/);
  assert.match(ui.goalNow().text, /wishes counts most.*same one again counts for less/);
  const from = s.t,
    seen = [];
  for (let i = 0; i < 600; i++) {
    s.t = from + i;
    if (i === 31) assert.equal(ui.story, id, 'then it’s the wish’s turn');
    for (const k of ['spire', 'small', 'build', 'ball', 'dream', 'percent', 'whelks'])
      if (met(s, k) && !seen.some((o) => o[0] === k)) seen.push([k, i]);
  }
  assert.equal(seen.length, 7);
  seen.forEach(([k, at], i) => assert.ok(at - (seen[i - 1]?.[1] ?? 0) >= 60, `${k} at ${at}`));
  s.t = from;
  ui.turnTo(id);
  assert.equal(ui.story, id, 'a player who asks for the wish gets it');
  s.heard = {};
  s.wishes.quick = true;
  startPace(s);
  assert.equal(met(s, 'whelks'), true, 'skipping the lessons skips the waiting, too');
});
test('something carried for a wish or a lesson knows where it belongs', () => {
  const w = wishes(),
    s = w.s,
    c = s.creature,
    [v0, v1] = s.villages,
    child = s.folk.find((f) => f.vid === v0.id) || s.folk[0];
  s.won = null;
  s.wishes.quick = false;
  s.wishes.open = { child: { fid: child.id, x: 0, z: 0 } };
  assert.equal(takeTo(w), null, 'an empty hand isn’t sent anywhere');
  w.hand.hold = child.id;
  assert.equal(takeTo(w).name, 'Cocklebay');
  const t = w.addThing('food', 0, 0, { amount: 5 });
  w.hand.hold = t.id;
  assert.equal(takeTo(w), null, 'food is for anybody once the lessons are over');
  s.wishes.open = { some_tale: { st: [{ ids: [t.id], to: { x: v1.x, z: v1.z } }] } };
  assert.equal(takeTo(w).name, v1.name);
  s.wishes.open = {};
  s.wishes.lesson = LESSONS.findIndex((l) => l.id === 'feed');
  assert.deepEqual(takeTo(w), { x: c.x, z: c.z, name: c.name });
});
test('settings are cleaned on the way in, and an old save’s choices are kept', () => {
  assert.deepEqual(tidy({ sound: false, music: true, helpers: 'few' }), {
    sound: false,
    music: true,
    vol: 1,
    mvol: 1,
    text: 1,
    sticky: false,
    helpers: 'few',
  });
  const odd = tidy({ vol: 7, mvol: 'loud', text: '9;} body{', calm: 'yes', sticky: 1, helpers: '<b>', more: 1 });
  assert.deepEqual(odd, { sound: true, music: true, vol: 1, mvol: 1, text: 1, sticky: false });
  assert.equal(tidy({ text: 1.3, calm: false }).text, 1.3);
  assert.deepEqual(tidy(null), tidy({}));
});
test('settings open over anything, hold it still, and give it back as it was', () => {
  const w = open(save('v1-won')),
    { ui, g, key } = play(w),
    S = ui.settings;
  for (const was of [false, true]) {
    g.paused = was; // the Spire, the Knots and dreams keep the island waiting already
    S.open();
    assert.equal(g.paused, true);
    key('KeyH');
    assert.equal(ui.home.on, false, 'keys don’t reach what’s behind it');
    key('Escape');
    assert.equal(S.on, false);
    assert.equal(g.paused, was);
  }
  S.set('calm', true);
  assert.equal(g.controls.calm, true);
  assert.ok(document.body.classList.contains('calm'));
  S.set('calm', false);
  assert.equal(document.body.classList.contains('calm'), false);
});
test('with “click once to pick up”, a thing stays in the hand until the next click', () => {
  const w = open(save('v1-won')),
    { c } = play(w),
    up = (button = 0) => c.up({ button, pointerId: 1, clientX: 5, clientY: 5, type: 'pointerup' });
  let dropped = 0;
  w.release = () => {
    dropped++;
    w.hand.hold = null;
  };
  const t = w.addThing('food', 0, 0, { amount: 5 });
  document.elementFromPoint = () => null;
  w.hand.hold = t.id;
  c.mode = 'hold';
  up();
  assert.equal(dropped, 1, 'without it, letting go puts it down');
  c.sticky = true;
  w.hand.hold = t.id;
  c.mode = 'hold';
  up();
  up(2);
  assert.equal(dropped, 1);
  assert.equal(c.mode, 'hold');
  c.down({ button: 0, pointerId: 1, clientX: 5, clientY: 5, pointerType: 'mouse' });
  up();
  assert.equal(dropped, 2);
  assert.equal(c.mode, null);
});
test('the list of controls has every key the game answers to', () => {
  const html = controlsHtml({ isle: 'own' });
  for (const k of [...'WASDQERFGBCVMHXTPLZ', 'Space', 'Shift', '&#91;', '&#93;', ',', '.'])
    assert.ok(html.includes(`<kbd>${k}</kbd>`), k);
  assert.doesNotMatch(controlsHtml({ isle: 'home' }), /Shaping/);
});
test('no British turns of phrase, and “undo” only ever means a Knot down there', () => {
  const bad =
      /\b(have (a|another) go|got round to|just the once|(walk|walking|lying|knock it) about|came round|comes round)\b/,
    lines = (f) =>
      readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')
        .split('\n')
        .filter((l) => !/^\s*(\/\/|\*)/.test(l))
        .map((l) => l.replace(/ \/\/ .*$/, ''));
  for (const f of [
    'talk',
    'smalltalk',
    'ui',
    'panels',
    'shaper',
    'bouts',
    'knots',
    'home',
    'small',
    'dream',
    'cloud',
    'account',
  ])
    for (const l of lines(f)) assert.doesNotMatch(l, bad, `${f}: ${l.trim().slice(0, 90)}`);
  assert.doesNotMatch(lines('knots').join('\n'), />Undo <kbd>|Undo a few moves|start over/i);
});
test('each game is told how to walk the first time it goes small, not each computer', () => {
  const src = readFileSync(new URL('../js/small.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /localStorage/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const s of [
    '<head>\n',
    '<link rel="stylesheet" href="./css/game.css">',
    '<script type="module" src="./js/main.js"></script>',
  ])
    assert.ok(html.replace(/\r\n/g, '\n').includes(s), 'the build looks for this line');
  assert.match(html, /<noscript>/);
});
test('when the picture stops, the game is saved and says so, and it clears if the picture comes back', async () => {
  const on = {},
    made = [],
    g = { playing: true, still: false, saved: 0, save: () => g.saved++ },
    make = document.createElement;
  document.createElement = () => (made.push(el()), made.at(-1));
  const now = globalThis.setTimeout;
  globalThis.setTimeout = (f) => (f(), 1);
  try {
    const { watchPicture } = await import('../js/sorry.js');
    watchPicture({ addEventListener: (k, f) => (on[k] = f) }, g);
    on.webglcontextlost({ preventDefault() {} });
    assert.equal(g.saved, 1);
    assert.equal(g.still, true);
    assert.match(made[0].querySelector('p').textContent, /Your game is saved/);
    on.webglcontextrestored();
    assert.equal(g.still, false);
  } finally {
    globalThis.setTimeout = now;
    document.createElement = make;
  }
});
test('pointing at a miracle says what it does and what it takes', () => {
  const w = open(save('v1-won'));
  play(w);
  const slots = $('#slots'),
    about = $('#about'),
    at = (k) => slots.ears.mouseover.at(-1)({ type: 'mouseover', target: { closest: () => ({ dataset: { m: k } }) } });
  w.s.god.skills.rain = 1;
  delete w.s.god.skills.quake;
  at('rain');
  assert.match(about.innerHTML, /Rain\..*Takes 30 Wonder/);
  at('quake');
  assert.match(about.innerHTML, /haven’t learned/);
  slots.ears.mouseleave.at(-1)({ type: 'mouseleave' });
  assert.equal(about.hidden, true);
});
test('a new game isn’t told about whelks, the ball or dreams before their turn', () => {
  const w = open(save('v1-won')),
    { ui } = play(w),
    s = w.s;
  s.won = null;
  s.heard = {};
  s.wishes.quick = false;
  startPace(s);
  s.t += 120;
  ui.news.clear();
  ui.news.log = [];
  ui.bouts.listen(w);
  w.emit('whelk', { st: 'ashore', m: 'rain' });
  assert.equal(s.heard.whelk, undefined);
  assert.doesNotMatch(JSON.stringify(ui.news.log), /washed up/);
  s.t += 400;
  assert.ok(met(s, 'whelks'));
  w.emit('whelk', { st: 'ashore', m: 'rain' });
  assert.match(JSON.stringify(ui.news.log), /washed up/);
});
test('the first knack waits until the last new thing has had its half minute', () => {
  const s = { t: 1000, isle: 'home', heard: { pace: 1000, goalup: 1000 }, wishes: {} };
  const at = (t) => roomy({ ...s, t: 1000 + t });
  assert.equal(at(10), false, 'the goal is showing');
  assert.equal(at(45), true);
  assert.equal(at(70), false, 'the Spire is about to be shown');
  assert.equal(at(80), false, 'and has just been');
  assert.equal(at(110), true);
  assert.equal(at(5000), true);
  assert.equal(roomy({ ...s, heard: {} }), true, 'old games wait for nothing');
});
test('answering a letter from the rack in the Spire takes you outside and can show you where to go', async () => {
  const { finished } = await import('./lib/answer.js'),
    { LETTERS, pile } = await import('../js/sim/letters.js'),
    s = JSON.parse(finished);
  s.post = { wait: 99, done: {} };
  for (const L of Object.values(LETTERS)) {
    const d = L.isle === s.isle ? s.wishes.done : (s.atlas[L.isle].tales ||= { done: {} }).done;
    d[L.after] = { good: 1, t: 9 };
  }
  const w = World.load(s).sail('sand');
  w.step(0.1);
  const { g, ui, c } = play(w),
    any = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : any), apply: () => undefined }),
    shown = [],
    press = (p) => (
      document.querySelector('#screen').onclick({
        target: { closest: (q) => (q === 'button' ? { dataset: { p } } : null) },
      }),
      w.step(0.05)
    );
  g.camera = {};
  Object.assign(ui.home, { view: any, prepare() {}, size() {} });
  c.seeTo = (x, z) => shown.push([x, z]);
  ui.home.enter();
  ui.home.leave();
  ui.home.back = w; // what the rack does before it opens a letter
  ui.post.read(pile(w.s).find((k) => LETTERS[k].isle === 'sand'));
  press('pick');
  assert.equal(ui.home.on, false);
  assert.equal(ui.home.back, null);
  ui.news.add('Back on Amberglass.');
  ui.news.tick(0.1);
  press('on');
  assert.ok(!ui.news.up.some((n) => n.text === 'Back on Amberglass.'), 'nothing’s left in front of what it shows you');
  assert.equal(ui.home.on, false, 'and it stays outside when the letter’s put down');
  assert.equal(shown.length, 1);
});
test('asked for ideas with a letter on the card, Posset and Urk talk about the letter', async () => {
  const { LETTER_TALK } = await import('../js/talk.js'),
    { LETTERS } = await import('../js/sim/letters.js');
  assert.deepEqual(Object.keys(LETTER_TALK).sort(), Object.keys(LETTERS).sort());
  for (const [id, two] of Object.entries(LETTER_TALK)) {
    assert.equal(two.length, 2, id);
    for (const lines of two) assert.deepEqual(lines.map((l) => l.slice(0, 2)), ['p:', 'u:'], id); // prettier-ignore
  }
  const w = await withLetter('ladder'),
    { ui } = play(w);
  w.s.post.open.read = true;
  Object.defineProperty(ui.post, 'up', { get: () => true });
  const v = w.s.post.open.v === 'wicked' ? 1 : 0,
    fill = (l) => l.slice(2).replaceAll('{n}', w.s.creature.name);
  assert.equal(ui.helpers.advice('p')[0].text, fill(LETTER_TALK.ladder[v][0]));
  assert.equal(ui.helpers.advice('u')[0].text, fill(LETTER_TALK.ladder[v][1]));
});
test('how a letter ended is said before ordinary news, and so is what they kept', () => {
  const news = new News();
  for (const t of ['A baby!', 'Another baby!', 'A new wish.']) news.add(t);
  news.add('They ate it all.', 'good', 'first');
  news.add('They’re keeping the plate.', 'plain', 'first');
  const said = [];
  for (let i = 0; i < 400; i++) for (const n of news.tick(0.1, 1)) if (!said.includes(n.text)) said.push(n.text);
  assert.deepEqual(said.slice(0, 2), ['They ate it all.', 'They’re keeping the plate.']);
  assert.match(readFileSync(new URL('../js/post.js', import.meta.url), 'utf8'), /to remember it by: \$\{k\}\.`, 'plain', 'first'\)/); // prettier-ignore
});
test('asking to be shown something clears away what’s in front of it, but not a warning', () => {
  const news = new News();
  news.add('Back on Hearthshell.');
  news.add('A storm is coming.', 'bad', 'first');
  news.tick(0.1, 3);
  news.hush();
  assert.deepEqual(news.up.map((n) => n.text), ['A storm is coming.']); // prettier-ignore
  assert.ok(
    news.log.some((n) => n.text === 'Back on Hearthshell.'),
    'it can still be read in the log',
  );
});
test('choosing where a grown little one will live for good asks a second time', () => {
  const w = startAt('ember'),
    { ui } = play(w),
    card = ui.little,
    asked = [];
  w.s.little = { st: 'up', t: 0, n: 0, kin: [], name: 'Scrap', species: 'owlmoth', align: 0, size: 1.4, age: 1e5, like: {}, seen: {}, did: {}, day: 1, book: [], mark: 0 }; // prettier-ignore
  w.step(0.1);
  card.sure = (isle) => asked.push(isle);
  card.askSea();
  document.querySelector('#screen').onclick?.({ target: { closest: () => ({ dataset: { isle: 'home' } }) } });
  assert.deepEqual(asked, ['home']);
  assert.equal(w.s.little.st, 'up', 'and it hasn’t gone anywhere yet');
});
