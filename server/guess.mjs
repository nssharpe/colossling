// Checks that guessing at one player's secret word slows down. node guess.mjs <server> <invitation code>. Uses up the minute's tries.
const [at, code] = process.argv.slice(2),
  rnd = () => [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join(''),
  name = `Test ${rnd().slice(0, 6)}`,
  key = rnd();
const post = async (path, o) => {
  const r = await fetch(at + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(o),
  });
  return [r.status, (await r.json()).error];
};
console.log('join', await post('/join', { name, key, code }));
const got = [];
for (let i = 0; i < 10; i++) got.push((await post('/in', { name, key: rnd() }))[0]);
console.log('ten guesses', got.join(' '), got.filter((s) => s === 403).length === 9 && got[9] === 429 ? 'ok' : 'BAD');
console.log('even the right one waits', await post('/in', { name, key }));
