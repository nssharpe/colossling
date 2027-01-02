// Keeps Colossling saves so a player can carry on from any device. Free Cloudflare plan: 10 ms of work a request, so the
// slow scrambling of the secret word happens in the browser (js/cloud.js) and only its result ever gets here.
// New players need an invitation. Nothing about a player is stored except the name they typed and their saves.
// Which pages may talk to it: the game's own address (SITE in wrangler.jsonc), and the computer it's being written on.
const LOCAL = /^(http:\/\/(localhost|127\.0\.0\.1):\d+|null)$/;
const allowed = (origin, env) => origin === (env.SITE || 'https://nssharpe.github.io') || LOCAL.test(origin);
const SLOTS = 3,
  MAX = 700000,
  RECENT = 6,
  DAYS = 14,
  PLAYERS = 60;
const enc = new TextEncoder(),
  hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-512', enc.encode(s)));
const codeKey = (s) =>
  sha(
    String(s ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ''),
  );
const newId = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
class No extends Error {
  constructor(status, code, more) {
    super(code);
    this.status = status;
    this.more = more;
  }
}

export const plainName = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ');
const nameKey = (s) => plainName(s).toLowerCase();
function checkName(s) {
  const n = plainName(s);
  if (!/^[\p{L}\p{N}][\p{L}\p{N} _.'-]{1,19}$/u.test(n)) throw new No(400, 'bad-name');
  return n;
}
function checkKey(k) {
  if (typeof k !== 'string' || !/^[0-9a-f]{64}$/.test(k)) throw new No(400, 'bad-key');
  return k;
}
function checkSave(o) {
  if (typeof o.body !== 'string' || o.body.length > MAX || !/^[A-Za-z0-9+/=]*$/.test(o.body))
    throw new No(400, 'bad-save');
  if (!Number.isInteger(o.v) || o.v < 0 || o.v > 999 || !Number.isInteger(o.base) || o.base < 0)
    throw new No(400, 'bad-save');
  const i = o.info;
  if (i !== null) {
    if (typeof i !== 'object' || Array.isArray(i)) throw new No(400, 'bad-save');
  }
  const info = i && {
    name: String(i.name ?? '')
      .replace(/[<>"`]/g, '')
      .slice(0, 16),
    species: String(i.species ?? '')
      .replace(/[^a-z]/g, '')
      .slice(0, 20),
    align: Number(i.align) || 0,
    size: Number(i.size) || 0,
    mins: Number(i.mins) || 0,
    isle: String(i.isle ?? '')
      .replace(/[^a-z]/g, '')
      .slice(0, 12),
    by: String(i.by ?? '')
      .replace(/[^0-9a-f]/g, '')
      .slice(0, 12),
  };
  return { v: o.v, base: o.base, body: o.body, info: JSON.stringify(info) };
}
const goodEggs = (e) =>
  Array.isArray(e) ? [...new Set(e.filter((x) => typeof x === 'string' && /^[a-z]{1,20}$/.test(x)))].slice(0, 12) : [];

async function slow(env, req, kind) {
  const { success } = await env[kind].limit({ key: req.headers.get('CF-Connecting-IP') || 'local' });
  if (!success) throw new No(429, 'slow-down');
}
// Guessing at one player's secret word gets slower and slower, wherever the tries come from. Never more than 15 minutes, so
// nobody can lock a player out for long, and devices already signed in don't notice. A quiet day wipes the count.
const FREE = 8,
  HOLD = 15 * 60000;
async function mayTry(env, name) {
  const f = await env.DB.prepare('SELECT until FROM fails WHERE name = ?').bind(name).first();
  if (f && f.until > Date.now()) throw new No(429, 'slow-down');
}
async function wrong(env, name) {
  const now = Date.now(),
    f = await env.DB.prepare(
      'INSERT INTO fails (name, n, at, until) VALUES (?1, 1, ?2, 0) ON CONFLICT (name) DO UPDATE SET n = CASE WHEN at < ?2 - 864e5 THEN 1 ELSE n + 1 END, at = ?2 RETURNING n',
    )
      .bind(name, now)
      .first();
  if (f.n > FREE)
    await env.DB.prepare('UPDATE fails SET until = ? WHERE name = ?')
      .bind(now + Math.min(HOLD, 30000 * 2 ** Math.min(10, f.n - FREE - 1)), name)
      .run();
  throw new No(403, 'no-match');
}
const right = (env, name) => env.DB.prepare('DELETE FROM fails WHERE name = ?').bind(name).run();
async function readBody(req) {
  if (+(req.headers.get('Content-Length') || 0) > MAX + 5000) throw new No(413, 'too-big');
  const t = await req.text();
  if (t.length > MAX + 5000) throw new No(413, 'too-big');
  let o;
  try {
    o = JSON.parse(t);
  } catch {
    throw new No(400, 'bad-json');
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new No(400, 'bad-json');
  return o;
}
async function who(env, req) {
  const t = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('Authorization') || '')?.[1];
  if (!t) throw new No(401, 'signed-out');
  const p = await env.DB.prepare('SELECT p.* FROM tokens t JOIN players p ON p.id = t.player WHERE t.hash = ?')
    .bind(await sha(t))
    .first();
  if (!p) throw new No(401, 'signed-out');
  p.token = t;
  return p;
}
async function welcome(env, id, shown) {
  const t = newId(32);
  await env.DB.prepare('INSERT INTO tokens (hash, player, made) VALUES (?, ?, ?)')
    .bind(await sha(t), id, Date.now())
    .run();
  return { token: t, id, name: shown };
}
// The key is already the result of a slow scramble. Mixing in a server secret means a copy of the database alone is no use to anybody.
const lock = (env, id, key) => sha(`${env.PEPPER || ''}|${id}|${key}`);
const heads =
  'SELECT s.slot, s.rev, s.at, s.v, s.info FROM saves s JOIN (SELECT slot, MAX(rev) AS rev FROM saves WHERE player = ?1 GROUP BY slot) h ON h.slot = s.slot AND h.rev = s.rev WHERE s.player = ?1';
const head = (r) => ({ slot: r.slot, rev: r.rev, at: r.at, v: r.v, info: JSON.parse(r.info) });

const api = {
  async 'POST /join'(env, req) {
    // use an invitation: a new player, or a new secret word for somebody who forgot theirs
    await slow(env, req, 'TRIES');
    const o = await readBody(req),
      name = checkName(o.name),
      key = checkKey(o.key),
      code = await codeKey(o.code);
    const inv = await env.DB.prepare('SELECT * FROM invites WHERE hash = ? AND left > 0').bind(code).first();
    if (!inv) throw new No(404, 'bad-invite');
    if (inv.player) {
      const p = await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(inv.player).first();
      if (!p || p.name !== nameKey(name)) throw new No(409, 'other-name');
      await env.DB.batch([
        env.DB.prepare('UPDATE players SET auth = ? WHERE id = ?').bind(await lock(env, p.id, key), p.id),
        env.DB.prepare('DELETE FROM tokens WHERE player = ?').bind(p.id),
        env.DB.prepare('DELETE FROM fails WHERE name = ?').bind(p.name),
        env.DB.prepare('UPDATE invites SET left = left - 1 WHERE hash = ?').bind(code),
      ]);
      return welcome(env, p.id, p.shown);
    }
    if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM players').first()).n >= PLAYERS) throw new No(503, 'full');
    if (await env.DB.prepare('SELECT 1 FROM players WHERE name = ?').bind(nameKey(name)).first())
      throw new No(409, 'name-taken');
    const used = await env.DB.prepare('UPDATE invites SET left = left - 1 WHERE hash = ? AND left > 0')
      .bind(code)
      .run();
    if (!used.meta.changes) throw new No(404, 'bad-invite');
    const id = newId(),
      now = Date.now();
    try {
      await env.DB.batch([
        env.DB.prepare('INSERT INTO players (id, name, shown, auth, made) VALUES (?, ?, ?, ?, ?)').bind(
          id,
          nameKey(name),
          name,
          await lock(env, id, key),
          now,
        ),
        ...(inv.body
          ? [
              env.DB.prepare(
                'INSERT INTO saves (player, slot, rev, at, v, day, info, body) VALUES (?, 0, 1, ?, ?, 1, ?, ?)',
              ).bind(id, now, inv.v, inv.info, inv.body),
            ]
          : []),
      ]);
    } catch (e) {
      await env.DB.prepare('UPDATE invites SET left = left + 1 WHERE hash = ?').bind(code).run();
      if (/UNIQUE/.test(e.message)) throw new No(409, 'name-taken');
      throw e;
    }
    return welcome(env, id, name);
  },
  async 'GET /invite'(env, req, url) {
    // what an invitation is for, so the page can say so
    await slow(env, req, 'TRIES');
    const inv = await env.DB.prepare('SELECT left, info, player FROM invites WHERE hash = ?')
      .bind(await codeKey(url.searchParams.get('c')))
      .first();
    if (!inv || inv.left < 1) throw new No(404, 'bad-invite');
    return { info: inv.info ? JSON.parse(inv.info) : null, forgot: !!inv.player };
  },
  async 'POST /in'(env, req) {
    await slow(env, req, 'TRIES');
    const o = await readBody(req),
      key = checkKey(o.key),
      name = nameKey(checkName(o.name));
    await mayTry(env, name);
    const p = await env.DB.prepare('SELECT * FROM players WHERE name = ?').bind(name).first();
    if (!p) throw new No(403, 'no-match');
    if (p.auth !== (await lock(env, p.id, key))) await wrong(env, name);
    await right(env, name);
    return welcome(env, p.id, p.shown);
  },
  async 'POST /out'(env, req) {
    const p = await who(env, req);
    await env.DB.prepare('DELETE FROM tokens WHERE hash = ?')
      .bind(await sha(p.token))
      .run();
    return {};
  },
  async 'POST /word'(env, req) {
    // a new secret word; every other device has to sign in again
    await slow(env, req, 'TRIES');
    const p = await who(env, req),
      o = await readBody(req);
    await mayTry(env, p.name);
    if (p.auth !== (await lock(env, p.id, checkKey(o.old)))) await wrong(env, p.name);
    await env.DB.batch([
      env.DB.prepare('UPDATE players SET auth = ? WHERE id = ?').bind(await lock(env, p.id, checkKey(o.key)), p.id),
      env.DB.prepare('DELETE FROM tokens WHERE player = ? AND hash != ?').bind(p.id, await sha(p.token)),
    ]);
    return {};
  },
  async 'GET /state'(env, req) {
    const p = await who(env, req);
    const r = await env.DB.prepare(heads).bind(p.id).all();
    return { id: p.id, name: p.shown, eggs: JSON.parse(p.eggs), slots: r.results.map(head) };
  },
  async 'GET /save'(env, req, url) {
    const p = await who(env, req),
      slot = +url.searchParams.get('slot'),
      rev = +url.searchParams.get('rev') || 0;
    const r = await env.DB.prepare(
      `SELECT * FROM saves WHERE player = ?1 AND slot = ?2 ${rev ? 'AND rev = ?3' : ''} ORDER BY rev DESC LIMIT 1`,
    )
      .bind(...(rev ? [p.id, slot, rev] : [p.id, slot]))
      .first();
    if (!r) throw new No(404, 'not-found');
    return { ...head(r), body: r.body };
  },
  async 'GET /older'(env, req, url) {
    const p = await who(env, req);
    const r = await env.DB.prepare(
      'SELECT slot, rev, at, v, info FROM saves WHERE player = ? AND slot = ? ORDER BY rev DESC',
    )
      .bind(p.id, +url.searchParams.get('slot'))
      .all();
    return { list: r.results.map(head) };
  },
  // `base` is the save this one carries on from. If another device got there first, nothing is written and the browser asks the player.
  async 'POST /save'(env, req, url) {
    await slow(env, req, 'SENDS');
    const p = await who(env, req),
      o = await readBody(req),
      s = checkSave(o),
      slot = +url.searchParams.get('slot');
    if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS) throw new No(400, 'bad-save');
    const now = Date.now(),
      was = await env.DB.prepare(
        'SELECT rev, at, v, info FROM saves WHERE player = ? AND slot = ? ORDER BY rev DESC LIMIT 1',
      )
        .bind(p.id, slot)
        .first(),
      top = was?.rev || 0;
    if (was && was.v > s.v) throw new No(409, 'old-game'); // an old copy of the page must not flatten a newer save
    if (top !== s.base)
      throw new No(409, 'elsewhere', {
        head: { slot, rev: top, at: was?.at, v: was?.v, info: was ? JSON.parse(was.info) : null },
      });
    // The first save of each day is kept longer than the rest.
    const day = !was || Math.floor(was.at / 864e5) !== Math.floor(now / 864e5) ? 1 : 0,
      rev = top + 1,
      eggs = goodEggs([...JSON.parse(p.eggs), ...goodEggs(o.eggs)]);
    try {
      await env.DB.prepare(
        'INSERT INTO saves (player, slot, rev, at, v, day, info, body) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
        .bind(p.id, slot, rev, now, s.v, day, s.info, s.body)
        .run();
    } catch (e) {
      if (/UNIQUE|constraint/i.test(e.message)) throw new No(409, 'elsewhere', { head: null });
      throw e;
    } // two devices in the same instant
    // So is one that somebody might want back: replaced from another computer, by an older save, or by nothing.
    const had = was && JSON.parse(was.info),
      keep = !!had && (o.keep === true || had.by !== JSON.parse(s.info)?.by);
    const tidy = [
      ...(keep
        ? [env.DB.prepare('UPDATE saves SET day = 1 WHERE player = ? AND slot = ? AND rev = ?').bind(p.id, slot, top)]
        : []),
      env.DB.prepare(
        'DELETE FROM saves WHERE player = ?1 AND slot = ?2 AND ((day = 0 AND rev <= ?3) OR rev IN (SELECT rev FROM saves WHERE player = ?1 AND slot = ?2 AND day = 1 ORDER BY rev DESC LIMIT 100 OFFSET ?4))',
      ).bind(p.id, slot, rev - RECENT, DAYS),
    ];
    if (eggs.length !== JSON.parse(p.eggs).length)
      tidy.push(env.DB.prepare('UPDATE players SET eggs = ? WHERE id = ?').bind(JSON.stringify(eggs), p.id));
    await env.DB.batch(tidy);
    return { rev, at: now, eggs };
  },
};

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '',
      fine = allowed(origin, env),
      url = new URL(req.url);
    const head = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin',
      ...(fine ? { 'Access-Control-Allow-Origin': origin } : {}),
    };
    if (req.method === 'OPTIONS')
      return new Response(null, {
        status: 204,
        headers: {
          ...head,
          'Access-Control-Allow-Methods': 'GET, POST',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type',
          'Access-Control-Max-Age': '86400',
        },
      });
    const say = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: head });
    try {
      const f = api[`${req.method} ${url.pathname}`];
      if (!f) throw new No(404, 'not-found');
      return say(await f(env, req, url));
    } catch (e) {
      if (e instanceof No) return say({ error: e.message, ...e.more }, e.status);
      console.error(e?.message);
      return say({ error: 'down' }, 503);
    }
  },
};
