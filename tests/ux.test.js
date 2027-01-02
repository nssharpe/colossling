// What the screens, keys and words do. One test for each mistake found reviewing the interface.
import test from 'node:test';
import assert from 'node:assert/strict';
import { play, save, open, el } from './lib/page.js';
import { two } from './lib/cloudlab.js';
import * as store from '../js/store.js';
import { startAt } from '../tools/pace.mjs';
import { startTussle, strawFoe } from '../js/sim/tussle.js';

// A tussle with the straw one, at the moment when a call has to be made.
function fight(w) {
  startTussle(w, strawFoe(w), 'straw');
  for (let i = 0; i < 400 && w.s.tussle.st !== 'tell'; i++) w.step(0.05);
  assert.equal(w.s.tussle.st, 'tell');
  return w.s.tussle;
}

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
