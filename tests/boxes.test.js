// Each signed-in player has a box of saves of their own, and it knows what the server hasn't heard about yet.
import test from 'node:test';
import assert from 'node:assert/strict';

const shelf = {}; globalThis.localStorage = { getItem: (k) => shelf[k] ?? null, setItem: (k, v) => { shelf[k] = String(v); }, removeItem: (k) => { delete shelf[k]; } };
const at = (name, t) => ({ t, v: 2, creature: { name, species: 'brambuck', align: 0, size: 1 } });

test('signing in shows that player’s islands and leaves this computer’s own alone', async () => {
  shelf['colossling:v1'] = JSON.stringify({ v: 1, slots: [{ at: 5, name: 'Moss', species: 'brambuck', align: 0, size: 1, mins: 9, state: at('Moss', 540) }, null, null], settings: { sound: false }, eggs: ['kettleback'] }); // from before there were boxes
  const S = await import('../js/store.js?boxes'); assert.equal(S.sync().slots[0].name, 'Moss');
  S.useBox('p1'); assert.equal(S.sync().slots[0], null); assert.equal(S.loadAll().settings.sound, false); assert.equal(S.deviceSlots()[0].name, 'Moss');
  S.openSlot(1); assert.equal(S.writeSlot(1, at('Fern', 60)), true); assert.equal(S.sync().slots[1].dirty, true);
  assert.ok(S.bringIn(0, 0)); assert.equal(S.sync().slots[0].name, 'Moss'); assert.equal(S.sync().slots[0].dirty, true); assert.ok(S.sync().eggs.includes('kettleback')); assert.equal(S.bringIn(0, 0), false, 'never over a game that is already there');
  S.useBox('p2'); assert.deepEqual(S.sync().slots, [null, null, null]);
  S.useBox(null, 'p2'); assert.equal(S.sync().slots[0].name, 'Moss'); assert.equal(S.sync().slots[1], null); assert.ok(!shelf['colossling:v1:p2'] && shelf['colossling:v1:p1']);
});

test('a save made while the last one was on its way still counts as unsent', async () => {
  const S = await import('../js/store.js?boxes2'); S.useBox('p3'); S.openSlot(0); S.writeSlot(0, at('Moss', 60)); const first = S.sync().slots[0].at;
  S.writeSlot(0, at('Moss', 120)); S.sent(0, first, 1); assert.equal(S.sync().slots[0].dirty, true); assert.equal(S.sync().revs[0], 1);
  S.sent(0, S.sync().slots[0].at, 2); assert.equal(S.sync().slots[0].dirty, false);
  S.clearSlot(0); assert.equal(S.sync().cleared[0], true); S.sent(0, undefined, 3); assert.equal(S.sync().cleared[0], false);
  S.clearSlot(1); assert.equal(S.sync().cleared[1], false, 'nothing to say about a slot the server never had');
});

test('a newer copy from another computer stops an older one being saved over it', async () => {
  const S = await import('../js/store.js?boxes3'); S.useBox('p4'); S.openSlot(0); S.writeSlot(0, at('Moss', 60));
  const other = await import('../js/store.js?boxes4'); other.useBox('p4'); other.takeSlot(0, other.asSlot(at('Moss', 900), { mins: 15, align: 0, size: 1 }), 4);
  assert.equal(S.writeSlot(0, at('Moss', 90)), 'elsewhere'); assert.equal(S.sync().slots[0].mins, 15); assert.equal(S.sync().revs[0], 4);
});
