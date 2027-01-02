// Signing in and saving online: nothing a player has played may ever be lost without them choosing it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { server, device, page, helper, pageFrom2026, two, apart } from './lib/cloudlab.js';
const old = JSON.parse(readFileSync(new URL('./saves/v1-pim.json', import.meta.url), 'utf8')),
  v1 = old.slots?.find(Boolean).state || old.slot?.state || old.state || old;

test('a game follows the player to another computer and back', async () => {
  const { a, b, S } = await two();
  assert.equal(b.has(), 'start');
  await b.load(0);
  await b.play('B1');
  assert.equal(await a.load(0), 'B1');
  await a.play('A2');
  assert.equal(await b.load(0), 'A2');
  assert.equal((await S.marks())[0], 'A2');
});
test('two computers that both played on ask the player, and the copy not chosen is still there much later', async () => {
  for (const mine of [true, false]) {
    const { a, S } = await apart();
    assert.ok(a.cloud.cloud.clash[0]);
    assert.equal(a.has(), 'A');
    await (mine ? a.cloud.keepMine(0) : a.cloud.takeTheirs(0));
    assert.equal(a.has(), mine ? 'A' : 'B');
    assert.equal((await S.marks())[0], mine ? 'A' : 'B');
    await a.load(0);
    for (let i = 0; i < 9; i++) await a.play(`later${i}`);
    assert.ok((await S.marks()).includes(mine ? 'B' : 'A'));
  }
});
test('choosing the other copy sticks even if the connection drops at any point along the way', async () => {
  for (let n = 1; n <= 5; n++)
    for (const how of [true, 'after']) {
      const { a, da, S } = await apart();
      let k = 0;
      da.down = () => ++k === n && how;
      await a.cloud.takeTheirs(0);
      da.down = () => false;
      const again = page(da);
      await again.cloud.pull();
      if (again.cloud.cloud.clash[0]) assert.fail(`asked again after ${n} ${how}`);
      await again.cloud.pull();
      assert.equal(again.has(), 'B', `${n} ${how}`);
      const kept = await S.marks();
      assert.equal(kept[0], 'B', `${n} ${how}`);
      assert.ok(kept.includes('A'), `${n} ${how}`);
    }
});
test('going back to an older save never loses the game being played', async () => {
  const c = await apart();
  await assert.rejects(c.a.cloud.goBack(0, 1), /two-copies/);
  assert.equal(c.a.has(), 'A');
  const { a, da, S } = await two();
  await a.load(0);
  await a.play('A1');
  da.down = (w) => /POST/.test(w);
  await a.play('A2');
  await assert.rejects(a.cloud.goBack(0, 1), /offline/);
  assert.equal(a.has(), 'A2');
  da.down = () => false;
  await a.cloud.goBack(0, 1);
  assert.equal(a.has(), 'start');
  await a.load(0);
  for (let i = 0; i < 9; i++) await a.play(`later${i}`);
  assert.ok((await S.marks()).includes('A2'));
});
test('the list of older saves leaves out only the save being played', async () => {
  const { a, da } = await two();
  await a.load(0);
  await a.play('A1');
  assert.deepEqual(
    (await a.cloud.older(0)).map((h) => h.rev),
    [1],
  );
  da.down = (w) => /POST/.test(w);
  await a.play('A2');
  da.down = () => false;
  assert.deepEqual(
    (await a.cloud.older(0)).map((h) => h.rev),
    [2, 1],
  );
  a.store.clearSlot(0);
  await a.cloud.push(true);
  assert.equal((await a.cloud.older(0))[0].rev, 2);
  await a.cloud.goBack(0, 2);
  assert.equal(a.has(), 'A1');
});
test('after signing out and in again, a new game never replaces the real one', async () => {
  const { a, da, S } = await two();
  await a.load(0);
  await a.play('REAL');
  assert.equal(await a.cloud.signOut(), true);
  da.down = (w) => /GET/.test(w);
  await a.cloud.signIn('kid', 'secret1');
  assert.equal(a.cloud.ready(), false);
  await a.begin(0, 'OTHER');
  da.down = () => false;
  await a.cloud.pull();
  assert.ok(a.cloud.cloud.clash[0]);
  assert.equal((await S.marks())[0], 'REAL');
  assert.equal(a.cloud.ready(), true);
});
test('a new game waits for a download, and stays out of a slot that has filled up', async () => {
  const { a, db, S } = await two();
  await a.begin(1, 'REAL');
  const b = page(db);
  let go;
  const gate = new Promise((r) => {
    go = r;
  });
  db.wait = (w) => (/GET \/save/.test(w) ? gate : 0);
  b.cloud.pull();
  const begun = b.begin(1, 'NEW');
  setTimeout(go, 50);
  assert.equal(await begun, 'taken');
  assert.equal(b.has(1), 'REAL');
  assert.deepEqual(await S.marks(1), ['REAL']);
});
test('starting over on a computer that is behind brings the newer game instead', async () => {
  const { a, b } = await two();
  await a.load(0);
  await a.play('NEWER');
  b.store.clearSlot(0);
  b.cloud.push(true);
  assert.equal(await b.begin(0, 'NEW'), 'taken');
  assert.equal(b.has(), 'NEWER');
});
test('a game played on while a download was under way is not written over', async () => {
  const { a, b, db } = await two();
  await a.load(0);
  await a.play('A1');
  await b.load(0);
  await a.load(0);
  await a.play('A2');
  let go;
  const gate = new Promise((r) => {
    go = r;
  });
  db.wait = (w) => (/GET \/save/.test(w) ? gate : 0);
  const p = b.cloud.pull();
  await new Promise((r) => setTimeout(r, 30));
  b.play('B2');
  go();
  await p;
  await b.cloud.settled(5000);
  assert.equal(b.has(), 'B2');
  await b.cloud.pull();
  assert.ok(b.cloud.cloud.clash[0]);
});
test('a save from the first version goes online, and one refused slot does not hold up the rest', async () => {
  const { a, S } = await two();
  a.store.clearSlot(0);
  await a.cloud.push(true);
  assert.equal(
    a.store.unpack(
      JSON.stringify({ game: 'colossling', v: 1, slot: { state: { ...v1, mark: 'OLD' } } }),
      0,
      (s) => !!a.World.load(structuredClone(s)),
    ),
    null,
  );
  await a.cloud.push(true);
  assert.equal((await S.marks())[0], 'OLD');
  assert.equal(a.cloud.unsent(), 0);
  await a.begin(1, 'S1');
  assert.equal((await S.marks(1))[0], 'S1');
  const m = a.store.sync();
  m.slots[0].state.v = 1;
  m.slots[0].state.creature = null;
  m.slots[0].state.egg = null;
  m.slots[0].dirty = true;
  a.store.saveAll();
  await a.play('S2');
  assert.equal((await S.marks(1))[0], 'S2');
});
test('signing out is refused while anything is unsent, including an emptied slot', async () => {
  const { a, da } = await two();
  da.down = () => true;
  a.store.clearSlot(0);
  assert.equal(await a.cloud.signOut(), false);
  da.down = () => false;
  assert.equal(await a.cloud.signOut(), true);
  const c = await apart();
  assert.equal(await c.a.cloud.signOut(), false);
});
test('players cannot see each other’s saves', async () => {
  const S = server();
  await S.invite('abc');
  const a = page(device(S)),
    b = page(device(S));
  await a.cloud.join('abc', 'Ann', 'secret1');
  await a.begin(0, 'ANN');
  await b.cloud.join('abc', 'Bob', 'secret2');
  assert.deepEqual(await b.cloud.older(0), []);
  await assert.rejects(b.cloud.goBack(0, 1), /not-found/);
});
test('an island shaped on one computer has the same hills on the other', async () => {
  const { a, b } = await two();
  await a.load(0);
  const w = a.world();
  w.s.knots = { home1: { n: 1 } };
  const own = a.world(w.sail('own'));
  for (let n = 0; n < 40; n++) own.terrain.land.H[3000 + n * 7] = 14;
  own.terrain.land.G.fill(2, 4000, 6000);
  await a.play('hills');
  assert.equal(await b.load(0), 'hills');
  const land = b.world().terrain.land;
  assert.ok(Math.abs(land.H[3070] - 14) < 0.3, `${land.H[3070]}`);
  assert.equal(land.G[5000], 2);
  await b.play('mine');
  await a.load(0);
  assert.ok(Math.abs(a.world().terrain.land.H[3070] - 14) < 0.3);
});
test('closing the tab sends the last stretch, and nobody is asked to choose over it', async () => {
  const { a, b, da, S } = await two();
  helper(da);
  await a.load(0);
  await a.play('A1');
  await a.close('A2');
  assert.equal((await S.marks())[0], 'A2');
  assert.equal(await b.load(0), 'A2');
  await b.play('B1');
  const again = page(da); // it never heard that A2 had arrived
  assert.equal(again.store.sync().slots[0].dirty, true);
  assert.equal(await again.load(0), 'B1');
  assert.equal((await S.marks())[0], 'B1');
  await again.play('A3');
  assert.equal(await b.load(0), 'A3');
});
test('the last stretch didn’t get there, and nobody else has played: it just carries on', async () => {
  const { a, da, S } = await two();
  helper(da);
  await a.load(0);
  da.down = () => true;
  await a.close('A2');
  da.down = () => false;
  const again = page(da);
  assert.equal(await again.load(0), 'A2');
  assert.equal((await S.marks())[0], 'A2');
});
test('when both really have played on, the player is still asked', async () => {
  const { a, b, da } = await two();
  helper(da);
  await a.load(0);
  da.down = (w) => (/POST/.test(w) ? 'after' : false);
  await a.play('A1'); // arrives, but this page isn't told
  da.down = () => true;
  await a.close('A2'); // doesn't
  da.down = () => false;
  assert.equal(await b.load(0), 'A1');
  await b.play('B1');
  const again = page(da);
  assert.equal(await again.load(0), 'choose');
  assert.equal(again.has(), 'A2');
  await again.cloud.takeTheirs(0);
  assert.equal(again.has(), 'B1');
});
test('if the older game had to be put back online, a signed-in player still has every game', async () => {
  const { a, b, da, S } = await two();
  await a.load(0);
  await a.play('A1');
  const old = await pageFrom2026(da);
  assert.equal(await old.load(0), 'A1');
  await old.play('A2');
  assert.equal((await S.marks())[0], 'A2');
  assert.equal(await b.load(0), 'A2');
  // And back to the newer one, which takes up what was played in between.
  const again = page(da);
  assert.equal(await again.load(0), 'A2');
  await again.play('A3');
  assert.equal(await b.load(0), 'A3');
  assert.deepEqual(again.store.aside(), []);
});
test('signing in that finishes after the player has gone off to play changes nothing here', async () => {
  const { S, a } = await two();
  await a.load(0);
  await a.play('A1');
  const c = page(device(S));
  await c.begin(0, 'local');
  let here = true;
  const going = c.cloud.signIn('kid', 'secret1', () => here);
  here = false;
  await assert.rejects(going, /left/);
  assert.equal(c.cloud.player(), null);
  assert.equal(await c.play('local2'), true);
  assert.equal(c.has(), 'local2');
  assert.equal((await S.marks())[0], 'A1');
  await c.cloud.signIn('kid', 'secret1', () => true);
  assert.equal(c.has(), 'A1');
});
