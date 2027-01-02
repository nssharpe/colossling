// Tries everything the save server does. node test.mjs <server address> <invitation code> <invitation code with a save>
const [at, code, gift] = process.argv.slice(2);
let bad = 0;
const rnd = () => [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('');
const call = async (m, path, o, token, origin = 'http://localhost:8784') => {
  const r = await fetch(at + path, {
    method: m,
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: o ? JSON.stringify(o) : undefined,
  });
  return { s: r.status, cors: r.headers.get('access-control-allow-origin'), ...(await r.json()) };
};
const ok = (what, yes, got) => {
  if (!yes) bad++;
  console.log(yes ? 'ok  ' : 'BAD ', what, yes ? '' : JSON.stringify(got).slice(0, 300));
};
const name = `Test ${rnd().slice(0, 6)}`,
  key = rnd(),
  save = (base, body = 'AAAA', v = 2) => ({
    base,
    v,
    body,
    info: { name: 'Moss<b>', species: 'brambuck', align: 0.5, size: 1, mins: 3, isle: 'home' },
    eggs: ['kettleback'],
  });
let r = await call('POST', '/join', { name, key, code: 'nope' });
ok('a made-up invitation is refused', r.s === 404, r);
r = await call('GET', `/invite?c=${gift}`);
ok('an invitation says what it holds', r.info?.name, r);
r = await call('POST', '/join', { name: '<x>', key, code });
ok('odd names are refused', r.s === 400, r);
const a = await call('POST', '/join', { name, key, code });
ok('joining works', a.token, a);
r = await call('POST', '/in', { name: name.toUpperCase(), key });
ok('signing in elsewhere works, whatever the capitals', r.token, r);
const b = r;
r = await call('POST', '/in', { name, key: rnd() });
ok('a wrong secret word is refused', r.s === 403, r);
r = await call('GET', '/state');
ok('nothing without signing in', r.s === 401, r);
r = await call('GET', '/state', null, a.token);
ok('a new player has no saves', r.slots?.length === 0, r);
ok('our page may read answers', r.cors === 'http://localhost:8784', r);
r = await call('GET', '/state', null, a.token, 'https://example.com');
ok('other pages may not', !r.cors, r);
r = await call('POST', '/save?slot=1', save(0), a.token);
ok('first save', r.rev === 1 && r.eggs[0] === 'kettleback', r);
r = await call('POST', '/save?slot=1', save(0, 'BBBB'), b.token);
ok('a device that is behind is told, not obeyed', r.s === 409 && r.error === 'elsewhere' && r.head.rev === 1, r);
r = await call('POST', '/save?slot=1', save(1, 'BBBB'), b.token);
ok('and can carry on once it has caught up', r.rev === 2, r);
r = await call('GET', '/save?slot=1', null, a.token);
ok('the other device gets it', r.body === 'BBBB' && r.info.name === 'Mossb', r);
r = await call('POST', '/save?slot=1', save(2, 'CCCC', 1), a.token);
ok('an old copy of the game cannot replace a newer save', r.error === 'old-game', r);
const two = await Promise.all([
  call('POST', '/save?slot=1', save(2, 'DDDD'), a.token),
  call('POST', '/save?slot=1', save(2, 'EEEE'), b.token),
]);
ok(
  'two at the same instant: one wins, one is told',
  two.filter((x) => x.rev === 3).length === 1 && two.filter((x) => x.s === 409).length === 1,
  two,
);
for (let i = 3; i < 12; i++) r = await call('POST', '/save?slot=1', save(i, 'FFFF'), a.token);
r = await call('GET', '/older?slot=1', null, a.token);
ok('a few older saves are kept', r.list?.length === 7 && r.list[0].rev === 12 && r.list.at(-1).rev === 1, r);
r = await call('GET', '/save?slot=1&rev=1', null, a.token);
ok('and can be fetched', r.body === 'AAAA', r);
r = await call('POST', '/save?slot=1', { base: 12, v: 2, body: '', info: null }, a.token);
ok('clearing a slot', r.rev === 13, r);
r = await call('GET', '/state', null, b.token);
ok('is seen everywhere', r.slots[0].info === null, r);
r = await call('POST', '/save?slot=7', save(0), a.token);
ok('no eighth slot', r.s === 400, r);
r = await call('POST', '/save?slot=0', { ...save(0), body: '<script>' }, a.token);
ok('no odd bodies', r.s === 400, r);
const key2 = rnd();
r = await call('POST', '/word', { old: key, key: key2 }, a.token);
ok('changing the secret word', r.s === 200, r);
r = await call('GET', '/state', null, b.token);
ok('signs the other devices out', r.s === 401, r);
r = await call('POST', '/save?slot=2', save(0, 'A'.repeat(690000)), a.token);
ok('a very big save fits', r.rev === 1, r);
r = await call('POST', '/out', {}, a.token);
r = await call('GET', '/state', null, a.token);
ok('signing out', r.s === 401, r);
console.log(bad ? `${bad} BAD` : 'ALL OK', name);
process.exit(bad ? 1 : 0);
