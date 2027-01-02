// Each signed-in player has a box of saves of their own, and it knows what the server hasn't heard about yet.
import test from 'node:test';
import assert from 'node:assert/strict';

const shelf = {};
globalThis.localStorage = {
  getItem: (k) => shelf[k] ?? null,
  setItem: (k, v) => {
    shelf[k] = String(v);
  },
  removeItem: (k) => {
    delete shelf[k];
  },
};
const at = (name, t) => ({ t, v: 2, creature: { name, species: 'brambuck', align: 0, size: 1 } });

test('signing in shows that player’s islands and leaves this computer’s own alone', async () => {
  shelf['colossling:v1'] = JSON.stringify({
    v: 1,
    slots: [
      { at: 5, name: 'Moss', species: 'brambuck', align: 0, size: 1, mins: 9, state: at('Moss', 540) },
      null,
      null,
    ],
    settings: { sound: false },
    eggs: ['kettleback'],
  }); // from before there were boxes
  const S = await import('../js/store.js?boxes');
  assert.equal(S.sync().slots[0].name, 'Moss');
  S.useBox('p1');
  assert.equal(S.sync().slots[0], null);
  assert.equal(S.loadAll().settings.sound, false);
  assert.equal(S.deviceSlots()[0].name, 'Moss');
  S.openSlot(1);
  assert.equal(S.writeSlot(1, at('Fern', 60)), true);
  assert.equal(S.sync().slots[1].dirty, true);
  assert.ok(S.bringIn(0, 0));
  assert.equal(S.sync().slots[0].name, 'Moss');
  assert.equal(S.sync().slots[0].dirty, true);
  assert.ok(S.sync().eggs.includes('kettleback'));
  assert.equal(S.bringIn(0, 0), false, 'never over a game that is already there');
  S.useBox('p2');
  assert.deepEqual(S.sync().slots, [null, null, null]);
  S.useBox(null, 'p2');
  assert.equal(S.sync().slots[0].name, 'Moss');
  assert.equal(S.sync().slots[1], null);
  const left = Object.keys(shelf).join(' ');
  assert.ok(!/:p2/.test(left) && /:p1/.test(left), left);
});

test('a game opened before signing in can’t be saved among the player’s own', async () => {
  const S = await import('../js/store.js?boxes4');
  S.useBox('p9');
  S.openSlot(0);
  S.writeSlot(0, at('Fern', 9000));
  S.useBox(null);
  S.openSlot(0);
  assert.equal(S.writeSlot(0, at('Moss', 60)), true);
  S.openSlot(1);
  assert.equal(S.writeSlot(1, at('Reed', 60)), true);
  S.useBox('p9'); // signing in finished late
  assert.equal(S.writeSlot(0, at('Moss', 80)), 'elsewhere');
  assert.equal(S.writeSlot(1, at('Reed', 80)), 'elsewhere', 'nor in an empty place');
  assert.deepEqual(
    S.sync().slots.map((s) => s && s.name),
    ['Fern', null, null],
  );
});
test('a save made while the last one was on its way still counts as unsent', async () => {
  const S = await import('../js/store.js?boxes2');
  S.useBox('p3');
  S.openSlot(0);
  S.writeSlot(0, at('Moss', 60));
  const first = S.sync().slots[0].at;
  S.writeSlot(0, at('Moss', 120));
  S.sent(0, first, 1);
  assert.equal(S.sync().slots[0].dirty, true);
  assert.equal(S.sync().revs[0], 1);
  S.sent(0, S.sync().slots[0].at, 2);
  assert.equal(S.sync().slots[0].dirty, false);
  S.clearSlot(0);
  assert.equal(S.sync().cleared[0], true);
  S.sent(0, undefined, 3);
  assert.equal(S.sync().cleared[0], false);
  S.clearSlot(1);
  assert.equal(S.sync().cleared[1], false, 'nothing to say about a slot the server never had');
});

test('a newer copy from another computer stops an older one being saved over it', async () => {
  const S = await import('../js/store.js?boxes3');
  S.useBox('p4');
  S.openSlot(0);
  S.writeSlot(0, at('Moss', 60));
  const other = await import('../js/store.js?boxes4');
  other.useBox('p4');
  other.takeSlot(0, other.asSlot(at('Moss', 900), { mins: 15, align: 0, size: 1 }), 4);
  assert.equal(S.writeSlot(0, at('Moss', 90)), 'elsewhere');
  assert.equal(S.sync().slots[0].mins, 15);
  assert.equal(S.sync().revs[0], 4);
});
test('pictures: one album for each game, one shelf for each player, and none left behind', async () => {
  const { useBox } = await import('../js/store.js'),
    { keep, album, bookOf } = await import('../js/album.js'),
    pic = 'data:image/jpeg;base64,AAAA',
    a = { book: null },
    b = { book: null };
  useBox(null);
  keep(bookOf(a), 'feet', pic);
  assert.notEqual(bookOf(a), bookOf(b));
  assert.equal(bookOf(a), a.book);
  assert.deepEqual(album(bookOf(b)), {});
  assert.deepEqual(album(bookOf(a)), { feet: pic });
  useBox('p1');
  assert.deepEqual(album(bookOf(a)), {});
  keep(bookOf(b), 'view', pic);
  useBox('p2');
  assert.deepEqual(album(bookOf(b)), {});
  useBox('p1');
  assert.deepEqual(album(bookOf(b)), { view: pic });
  useBox(null, 'p1');
  assert.ok(!Object.keys(shelf).some((k) => k.endsWith(':p1')), 'signing out takes the pictures too');
  assert.deepEqual(album(bookOf(a)), { feet: pic });
});
test('when the browser runs out of room, the pictures go and the game is still saved', async () => {
  const { useBox, loadAll, saveAll } = await import('../js/store.js'),
    { keep, album } = await import('../js/album.js'),
    real = localStorage.setItem,
    pic = `data:image/jpeg;base64,${'A'.repeat(4000)}`;
  useBox('full');
  keep('abcdefghjk', 'feet', pic);
  localStorage.setItem = (k, v) => {
    const others = Object.entries(shelf).reduce((n, [q, o]) => n + (q === k ? 0 : o.length), 0);
    if (others + String(v).length > used + 200) throw new Error('full');
    real(k, v);
  };
  const used = Object.values(shelf).reduce((n, o) => n + o.length, 0);
  try {
    loadAll().settings.note = 'x'.repeat(2000);
    assert.equal(saveAll(), true);
    assert.deepEqual(album('abcdefghjk'), {});
  } finally {
    localStorage.setItem = real;
    useBox(null, 'full');
  }
});
