// How games are kept in the browser: nothing that can't be read is ever written over, moving from the old single record to
// one for each slot can be cut off anywhere, and a window still running the old game can't hurt the new records.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { World } from '../js/sim/world.js';

const dir = new URL('./saves/', import.meta.url),
  files = readdirSync(dir),
  state = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')),
  OLD = 'colossling:v1';
// A browser's storage. `room` is how many characters fit. After `dies` more changes the page is gone and nothing it does counts.
let box = {},
  room = Infinity,
  dies = Infinity;
const size = () => Object.entries(box).reduce((n, [k, v]) => n + k.length + v.length, 0);
globalThis.localStorage = {
  getItem: (k) => box[k] ?? null,
  setItem: (k, v) => {
    if (size() - (box[k]?.length ?? -k.length) + String(v).length > room) throw new Error('full');
    if (--dies >= 0) box[k] = String(v);
  },
  removeItem: (k) => {
    if (--dies >= 0) delete box[k];
  },
};
const fresh = (o = {}) => {
  box = o;
  room = dies = Infinity;
};
let n = 0;
const page = (id) =>
  import(`../js/store.js?keeping${n++}`).then((S) => {
    S.useBox(id);
    return S;
  });
const oldPage = (id) =>
  import(`./lib/store2026.js?keeping${n++}`).then((S) => {
    S.useBox(id);
    return S;
  });
const slot = (f, at, more) => {
    const s = state(f),
      who = s.creature || s.egg;
    return { at, name: who.name, species: who.species, align: 0, size: 1, mins: 3, state: s, ...more };
  },
  before = (slots, more = {}) =>
    JSON.stringify({
      v: 1,
      slots,
      settings: { sound: false, music: true },
      eggs: ['kettleback'],
      revs: [3, 0, 7],
      cleared: [false, false, false],
      want: [0, 0, 0],
      got: true,
      mark: 'abcdef012345',
      ...more,
    }),
  three = () => [
    slot('v1-pim.json', 1700000000001),
    slot('v4-snow.json', 1700000000002, { dirty: true }),
    slot('v5-tide.json', 1700000000003),
  ],
  at = (name, t) => ({ t, v: 2, creature: { name, species: 'brambuck', align: 0, size: 1 } }),
  names = (S) => S.sync().slots.map((s) => s && s.name);

test('every game in the old single record moves to a place of its own, whole', async () => {
  for (let i = 0; i < files.length; i += 3) {
    const list = [0, 1, 2].map((k) => (files[i + k] ? slot(files[i + k], 1700000000000 + k) : null));
    fresh({ [OLD]: before(list) });
    for (const S of [await page(), await page()]) {
      const m = S.sync();
      list.forEach((s, k) => assert.deepEqual(m.slots[k], s));
      assert.deepEqual(m.revs, [3, 0, 7]);
      assert.equal(m.settings.sound, false);
      assert.deepEqual(m.eggs, ['kettleback']);
      assert.equal(m.mark, 'abcdef012345');
      assert.equal(m.got, true);
      list.forEach((s, k) => s && assert.ok(World.load(S.openSlot(k))));
      assert.deepEqual(S.aside(), []);
    }
    assert.ok(box[OLD].length < 3000, 'the old record is only a note now');
  }
});
test('the page can close at any moment of the move and nothing is lost or doubled', async () => {
  const list = three(),
    was = before(list);
  for (const id of [undefined, 'p1'])
    for (let k = 0; k < 9; k++) {
      fresh({ [id ? `${OLD}:${id}` : OLD]: was });
      dies = k;
      await page(id);
      dies = Infinity;
      const S = await page(id);
      assert.deepEqual(S.sync().slots, list, `closed after ${k}`);
      assert.deepEqual(S.sync().revs, [3, 0, 7]);
      assert.deepEqual(S.sync().eggs, ['kettleback']);
      assert.deepEqual(S.aside(), []);
    }
});
test('with no room to move, the games stay where they are and can still be played and saved', async () => {
  const list = three();
  fresh({ [OLD]: before(list) });
  room = size() + 500;
  let S = await page();
  assert.deepEqual(S.sync().slots, list);
  assert.equal(JSON.parse(box[OLD]).slots[0].name, list[0].name);
  S.openSlot(1);
  const next = { ...list[1].state, t: 99999, things: [] };
  assert.equal(S.writeSlot(1, next), true);
  S = await page();
  assert.equal(S.sync().slots[1].state.t, 99999);
  assert.deepEqual(S.sync().slots[0], list[0]);
  room = Infinity;
  S = await page();
  assert.equal(S.sync().slots[1].state.t, 99999);
  assert.ok(box[OLD].length < 3000, 'moved as soon as there was room');
  assert.deepEqual(S.aside(), []);
});
test('a window still running the old game can’t wipe anything, and what it played is collected', async () => {
  fresh({ [OLD]: before([slot('v1-pim.json', 5), null, null]) });
  const old = await oldPage();
  old.openSlot(0);
  assert.equal(old.writeSlot(0, { ...state('v1-pim.json'), t: 1000 }), true);
  const S = await page();
  assert.equal(S.sync().slots[0].state.t, 1000);
  // The old window has to stop, and is told why.
  assert.equal(old.writeSlot(0, { ...state('v1-pim.json'), t: 1020 }), 'elsewhere');
  assert.ok(old.openSlot(0).v > 900, 'the old game says that save is newer than the page');
  S.openSlot(0);
  assert.equal(S.writeSlot(0, { ...state('v1-pim.json'), t: 2000 }), true);
  // Everything else the old game can do to its record.
  old.sync().settings.sound = true;
  old.saveAll();
  old.clearSlot(0);
  old.mark();
  assert.equal(S.sync().slots[0].state.t, 2000);
  box[OLD] = '{"v":1,"slots":[nu';
  assert.equal(S.sync().slots[0].state.t, 2000);
  delete box[OLD];
  assert.equal(S.sync().slots[0].state.t, 2000);
  assert.equal((await page()).sync().slots[0].state.t, 2000);
});
test('signing out in an old window leaves the new window’s games alone', async () => {
  fresh({ [`${OLD}:p1`]: before(three()) });
  const old = await oldPage('p1'),
    S = await page('p1');
  old.useBox(null, 'p1');
  S.openSlot(0);
  assert.equal(S.writeSlot(0, { ...state('v1-pim.json'), t: 5000 }), true);
  assert.deepEqual(names(await page('p1')), names(S));
});
test('a game begun in an old window is taken in, and one played in both is set aside whole', async () => {
  fresh({ [OLD]: before([slot('v1-pim.json', 5), null, null]) });
  const S = await page(),
    old = await oldPage();
  old.openSlot(1);
  old.writeSlot(1, at('Fern', 60));
  assert.deepEqual(names(S), [slot('v1-pim.json', 5).name, 'Fern', null]);
  S.openSlot(2);
  S.writeSlot(2, at('Moss', 600));
  old.openSlot(2);
  old.writeSlot(2, at('Reed', 60));
  assert.equal(names(S)[2], 'Moss');
  const [spare] = S.aside();
  assert.equal(spare.kind, 'spare');
  assert.equal(
    S.unpack(spare.text, 2, () => true),
    null,
    'and it opens from a file',
  );
  assert.equal(names(S)[2], 'Reed');
  S.throwAway(spare.key);
  assert.deepEqual(S.aside(), []);
  assert.deepEqual((await page()).aside(), []);
});
test('a record with its end missing gives back the games that are whole, and is kept as it was found', async () => {
  const list = three(),
    whole = before(list),
    cut = whole.slice(0, whole.length - 3000);
  fresh({ [OLD]: cut });
  let S = await page();
  assert.deepEqual(S.sync().slots, [list[0], list[1], null]);
  const m = S.sync();
  m.settings.sound = true;
  assert.equal(S.saveAll(), true);
  S.openSlot(2);
  S.writeSlot(2, at('Moss', 60));
  S = await page();
  assert.deepEqual(names(S), [list[0].name, list[1].name, 'Moss']);
  assert.deepEqual(
    S.aside().map((a) => [a.kind, a.text === cut]),
    [['torn', true]],
  );
  S.throwAway(S.aside()[0].key);
  S = await page();
  assert.deepEqual(S.aside(), []);
  assert.deepEqual(names(S), [list[0].name, list[1].name, 'Moss']);
});
test('a hole anywhere in the record costs no more than the game it’s in', async () => {
  const list = three(),
    whole = before(list),
    marks = list.map((s) => whole.indexOf(`{"at":${s.at}`));
  for (const hit of [0, 1, 2])
    for (const junk of ['\u0000\u0000', '"', '}]', '{[']) {
      const p = marks[hit] + 400;
      fresh({ [OLD]: whole.slice(0, p) + junk + whole.slice(p + 40) });
      const S = await page(),
        got = S.sync().slots;
      for (const k of [0, 1, 2]) if (k !== hit) assert.deepEqual(got[k], list[k], `${hit} ${junk} ${k}`);
      assert.equal(S.aside().length, got[hit] ? 0 : 1);
      if (!got[hit]) assert.deepEqual(S.sync().revs, [3, 0, 7]);
    }
});
test('a record this game doesn’t know is left readable, whatever is done next', async () => {
  for (const odd of [
    '',
    'x',
    '[]',
    '5',
    '{"v":2,"slots":[]}',
    '{"v":1}',
    before([7, null, { at: 5, name: 'Nobody' }]),
  ]) {
    fresh({ [OLD]: odd });
    const S = await page();
    assert.deepEqual(S.sync().slots, [null, null, null]);
    S.openSlot(0);
    S.writeSlot(0, at('Moss', 60));
    const again = await page();
    assert.equal(names(again)[0], 'Moss');
    assert.ok(again.aside().length > 0, odd);
    assert.ok(again.aside().every((a) => odd.includes(a.text)));
  }
});
test('one damaged game doesn’t touch the others, and its text is kept', async () => {
  fresh({ [OLD]: before(three()) });
  let S = await page();
  const k = Object.keys(box).find((o) => o.endsWith(':1')),
    cut = box[k].slice(0, -200);
  box[k] = cut;
  const open = S.sync().slots[1];
  assert.equal(open, null);
  S = await page();
  assert.deepEqual(names(S), [three()[0].name, null, three()[2].name]);
  assert.equal(S.aside()[0].text, cut);
  const all = Object.keys(box).find((o) => o.endsWith(':all'));
  box[all] = box[all].slice(0, 9);
  S = await page();
  assert.deepEqual(names(S), [three()[0].name, null, three()[2].name]);
  assert.deepEqual(S.sync().eggs, ['kettleback'], 'every game knows which eggs were found');
  assert.equal(S.aside().length, 2);
});
test('a damaged record that can’t be copied anywhere is not written over', async () => {
  const cut = before(three()).slice(0, 90000);
  fresh({ [OLD]: cut });
  room = size() + 400;
  const S = await page();
  S.openSlot(0);
  S.writeSlot(0, at('Moss', 60));
  S.saveAll();
  assert.equal(box[OLD], cut);
  assert.equal(S.aside()[0].text, cut);
  S.throwAway(S.aside()[0].key);
  assert.equal(S.writeSlot(0, at('Moss', 90)), true);
  assert.equal(names(await page())[0], 'Moss');
});
test('pictures make room oldest first, and only as many as it takes', async () => {
  fresh();
  const S = await page(),
    A = await import('../js/album.js'),
    shared = await import('../js/store.js'), // the one album.js uses
    pic = (c) => `data:image/jpeg;base64,${c.repeat(1000)}`;
  shared.useBox(null);
  for (const k of ['a', 'b', 'c']) A.keep('first', k, pic('A'));
  for (const k of ['d', 'e']) A.keep('second', k, pic('B'));
  A.keep('first', 'a', pic('C')); // taken again, so now it's the newest
  const left = () => ['first', 'second'].map((b) => Object.keys(A.album(b)).join(''));
  assert.deepEqual(left(), ['bca', 'de']);
  S.openSlot(0);
  assert.equal(S.writeSlot(0, at('Moss', 60)), true);
  room = size() + 300;
  const big = (k) => ({ ...at('Moss', 60), note: 'x'.repeat(k) });
  assert.equal(S.writeSlot(0, big(900)), true);
  assert.deepEqual(left(), ['bca', 'e']);
  assert.equal(S.letGo(), 1);
  assert.equal(S.writeSlot(0, big(3100)), true);
  assert.deepEqual(left(), ['ca', '']);
  // More than all of them would free: they stay, and the game stays in memory until there's room.
  assert.equal(S.writeSlot(0, big(90000)), false);
  assert.deepEqual(left(), ['ca', '']);
  assert.equal(S.sync().slots[0].state.note.length, 90000);
  assert.match(S.pack(0), /x{90000}/);
  assert.equal((await page()).sync().slots[0].state.note.length, 3100);
  room = Infinity;
  assert.equal(S.saveAll(), true);
  assert.equal((await page()).sync().slots[0].state.note.length, 90000);
  room = size() + 300;
  assert.equal(A.keep('third', 'z', pic('D')), true);
  assert.deepEqual(left(), ['a', '']);
});
test('a game played in two windows is never lost, even with no room to set one aside', async () => {
  for (const full of [true, false]) {
    fresh({ [OLD]: before([slot('v1-pim.json', 5), null, null]) });
    const old = await oldPage();
    old.openSlot(0);
    const S = await page();
    S.openSlot(0);
    assert.equal(S.writeSlot(0, { ...state('v1-pim.json'), t: 5000 }), true);
    const mine = S.pack(0);
    // The old window was halfway through a save of its own, from before the note was left.
    box[OLD] = before([slot('v1-pim.json', 9, { state: { ...state('v1-pim.json'), t: 7777 } }), null, null]);
    if (full) room = size() + 50;
    else for (let k = 1; k <= 9; k++) box[`colossling:2:here:spare${k}`] = mine.replace('5000', `600${k}`);
    S.sync();
    for (let k = 1; k < 4; k++) S.writeSlot(0, { ...state('v1-pim.json'), t: 5000 + k });
    assert.equal(JSON.parse(box[OLD]).slots[0].state.t, 7777, 'still there, in the old place');
    // As soon as there's room, it's offered to the player.
    room = Infinity;
    delete box['colossling:2:here:spare4'];
    const again = await page();
    assert.ok(again.sync() && again.aside().some((a) => /7777/.test(a.text)));
    assert.equal(again.sync().slots[0].state.t, 5003);
  }
});
test('settings have a place of their own, are tidied on the way in, and reach every open window', async () => {
  fresh({
    [OLD]: before([slot('v1-pim.json', 5), null, null], {
      settings: { sound: false, music: true, helpers: 'few', vol: 'loud' },
    }),
  });
  const a = await page(),
    b = await page();
  assert.equal(a.sync().settings.helpers, 'few');
  assert.equal(a.sync().settings.vol, 1);
  a.sync().settings.text = 1.3;
  a.saveAll();
  assert.equal(b.sync().settings.text, 1.3);
  b.openSlot(0);
  b.writeSlot(0, at('Moss', 60));
  b.sync().settings.sound = true;
  b.saveAll();
  assert.equal(a.sync().settings.text, 1.3);
  assert.equal(a.sync().settings.sound, true);
  const all = Object.keys(box).find((k) => /:all$/.test(k));
  box[all] = box[all].replace('1.3', '"<b>"');
  assert.equal((await page()).sync().settings.text, 1);
  assert.equal(a.sync().settings.text, 1);
});
test('a deleted game stays until the new one is saved, and an old window can’t bring it back', async () => {
  fresh({ [OLD]: before(three()) });
  const old = await oldPage(),
    S = await page(),
    agreed = S.stamp(0);
  assert.equal(S.changed(0, agreed), false);
  assert.equal(names(await page())[0], three()[0].name);
  S.giveUp(0);
  S.openSlot(0);
  assert.equal(S.writeSlot(0, at('Moss', 1)), true);
  old.sync();
  old.saveAll();
  assert.equal(names(await page())[0], 'Moss');
  assert.equal(S.changed(0, agreed), true);
});
test('if the older game had to be put back online, everything is still there when the newer one returns', async () => {
  const list = three();
  fresh({ [OLD]: before(list) });
  const S = await page();
  S.openSlot(0);
  S.writeSlot(0, at('Moss', 900));
  // The older game comes back. It lists the games it knew about, and refuses to open them rather than spoil them.
  const old = await oldPage();
  assert.deepEqual(names(old), [list[0].name, list[1].name, list[2].name]);
  for (const i of [0, 1, 2]) assert.ok(old.openSlot(i).v > 900);
  // Somebody starts again in one of the places.
  old.clearSlot(1);
  old.openSlot(1);
  assert.equal(old.writeSlot(1, at('Fern', 60)), true);
  // And then the newer one returns.
  const back = await page();
  assert.deepEqual(names(back), ['Moss', list[1].name, list[2].name]);
  assert.equal(back.sync().slots[0].state.t, 900);
  assert.match(back.aside()[0].text, /Fern/);
});
test('an older copy of the game never says that a place with a new game in it is empty', async () => {
  fresh();
  const S = await page();
  S.openSlot(1);
  S.writeSlot(1, at('Moss', 60));
  const old = await oldPage();
  assert.deepEqual(names(old), [null, 'Moss', null]);
  assert.ok(old.openSlot(1).v > 900);
  S.openSlot(0);
  S.writeSlot(0, at('Fern', 60));
  assert.deepEqual(names(old), ['Fern', 'Moss', null]);
  S.clearSlot(1);
  assert.deepEqual(names(old), ['Fern', null, null]);
  assert.deepEqual(names(await page()), ['Fern', null, null]);
});
test('saving one game doesn’t write the others again', async () => {
  fresh({ [OLD]: before(three()) });
  const S = await page(),
    wrote = [],
    set = localStorage.setItem;
  S.openSlot(0);
  S.writeSlot(0, at('Moss', 50));
  localStorage.setItem = (k, v) => {
    wrote.push(k);
    set(k, v);
  };
  S.writeSlot(0, at('Moss', 60));
  S.writeSlot(0, at('Moss', 80));
  localStorage.setItem = set;
  assert.equal(new Set(wrote).size, 1);
});
