// Makes an invitation link. The code itself is only ever in the link: the database keeps a scrambled copy.
//   node invite.mjs "for whom"                        a new player with nothing yet (add a number for several people: 5)
//   node invite.mjs "for whom" 1 "path/to/save.json"  a new player who starts with that saved game
//   node invite.mjs --forgot "Player name"            lets that player choose a new secret word
// Add --local to use the test database.
import { SITE } from '../js/config.js';
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, rmSync } from 'node:fs';
const here = import.meta.dirname,
  args = process.argv.slice(2),
  local = args.includes('--local'),
  forgot = args.includes('--forgot'),
  [who = '', count = '1', file] = args.filter((a) => !a.startsWith('--'));
const abc = 'abcdefghjkmnpqrstuvwxyz23456789',
  raw = [...randomBytes(16)].map((b) => abc[b % abc.length]).join(''),
  hash = createHash('sha512').update(raw).digest('hex'),
  q = (s) => (s === null ? 'NULL' : typeof s === 'number' ? s : `'${String(s).replace(/'/g, "''")}'`);
if (!/^[1-9]\d?$/.test(count)) throw new Error('The number of people must be from 1 to 99.');
let info = null,
  body = null,
  v = null;
if (file) {
  const { slot: s } = JSON.parse(readFileSync(file, 'utf8'));
  info = JSON.stringify({
    name: s.name,
    species: s.species,
    align: s.align,
    size: s.size,
    mins: s.mins,
    isle: s.state.isle || 'home',
  });
  body = gzipSync(JSON.stringify(s.state)).toString('base64');
  v = s.state.v;
  if (!Number.isInteger(v) || v < 1 || v > 999) throw new Error('That isn’t a Colossling save.');
}
const sql = forgot
  ? `INSERT INTO invites (hash, left, note, player, made) SELECT ${q(hash)}, 1, 'forgot', id, ${Date.now()} FROM players WHERE name = ${q(who.trim().toLowerCase())};`
  : `INSERT INTO invites (hash, left, note, info, body, v, made) VALUES (${q(hash)}, ${+count}, ${q(who)}, ${q(info)}, ${q(body)}, ${q(v)}, ${Date.now()});`;
const tmp = `${here}/.invite-${raw.slice(0, 6)}.sql`;
writeFileSync(tmp, sql);
try {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'colossling-saves', local ? '--local' : '--remote', '--yes', '--file', tmp],
    { cwd: here, stdio: ['ignore', 'ignore', 'inherit'], shell: true },
  );
} finally {
  rmSync(tmp);
}
if (forgot) {
  // nothing was written if nobody has that name
  const out = execFileSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      'colossling-saves',
      local ? '--local' : '--remote',
      '--yes',
      '--json',
      '--command',
      `"SELECT COUNT(*) AS n FROM invites WHERE hash = '${hash}'"`,
    ],
    { cwd: here, stdio: ['ignore', 'pipe', 'inherit'], shell: true, encoding: 'utf8' },
  );
  if (!JSON.parse(out.slice(out.indexOf('[')))[0].results[0].n) {
    console.error(`No player is called "${who}".`);
    process.exit(1);
  }
}
const code = raw.match(/.{4}/g).join('-'),
  link = `${local ? 'http://localhost:8784/' : SITE}#join=${code}`;
if (!local) {
  mkdirSync(`${here}/../dist/family-saves`, { recursive: true });
  appendFileSync(
    `${here}/../dist/family-saves/invitations.txt`,
    `${who}${+count > 1 ? ` (good for ${count} people)` : ''}\n${link}\n\n`,
  );
}
console.log(link);
