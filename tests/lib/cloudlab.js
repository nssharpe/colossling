// The real save server and the real browser code, talking to each other in memory. Nothing here touches the network.
// `server()` is a fresh database, `device(srv)` a computer with its own storage, and `page(device)` one visit to the game on it.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
const root = `${import.meta.dirname}/../../`,
  worker = (await import('../../server/worker.js')).default;
const bundle = async (plugins) =>
    (
      await build({
        stdin: {
          contents:
            "export * as cloud from './cloud.js'; export * as store from './store.js'; export { World } from './sim/world.js';",
          resolveDir: `${root}js`,
          loader: 'js',
        },
        bundle: true,
        format: 'cjs',
        write: false,
        charset: 'utf8',
        plugins,
      })
    ).outputFiles[0].text,
  code = await bundle([]);
// The same, but keeping its saves the way the game did until January 2027.
const store2026 = {
  name: 'store2026',
  setup: (b) =>
    b.onResolve({ filter: /^\.\/store\.js$/ }, () => ({ path: `${root.replaceAll('\\', '/')}tests/lib/store2026.js` })),
};
let code2026 = null;
export const pageFrom2026 = async (d) => page(d, (code2026 ||= await bundle([store2026])));

export function server() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(`${root}server/schema.sql`, 'utf8'));
  const run = (p) => {
    const nums = [...p.sql.matchAll(/\?(\d+)/g)].map((m) => +m[1]);
    return [db.prepare(p.sql), nums.length ? [Object.fromEntries(nums.map((n) => [`?${n}`, p.args[n - 1]]))] : p.args];
  };
  const prepare = (sql, args = []) => ({
    sql,
    args,
    bind: (...a) => prepare(sql, a),
    async first() {
      const [s, a] = run(this);
      return s.get(...a) ?? null;
    },
    async all() {
      const [s, a] = run(this);
      return { results: s.all(...a) };
    },
    async run() {
      const [s, a] = run(this);
      return { meta: { changes: Number(s.run(...a).changes) } };
    },
  });
  const yes = { limit: async () => ({ success: true }) },
    env = {
      DB: {
        prepare,
        batch: async (list) => {
          const out = [];
          for (const p of list) out.push(await p.run());
          return out;
        },
      },
      TRIES: yes,
      SENDS: yes,
      PEPPER: 'test',
    };
  return {
    env,
    async invite(word) {
      const h = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(word));
      db.prepare('INSERT INTO invites (hash, left, made) VALUES (?, 9, 0)').run(Buffer.from(h).toString('hex'));
    },
    // What every kept save in a slot says, newest first.
    async marks(slot = 0) {
      const { grow } = page(device(this)).cloud,
        out = [];
      for (const r of db.prepare('SELECT body FROM saves WHERE slot = ? ORDER BY rev DESC').all(slot))
        out.push(r.body ? (await grow(r.body)).mark : '-');
      return out;
    },
  };
}
export function device(srv) {
  const box = new Map();
  return {
    srv,
    box,
    down: () => false,
    wait: null,
    storage: {
      getItem: (k) => box.get(k) ?? null,
      setItem: (k, v) => {
        box.set(k, String(v));
      },
      removeItem: (k) => box.delete(k),
    },
  };
}
// The real service worker on a device, for what happens once the page has gone.
const swCode = readFileSync(`${root}web/sw.js`, 'utf8');
export function helper(d) {
  const on = {},
    jobs = [];
  new Function('self', 'fetch', 'caches', swCode)(
    { addEventListener: (k, f) => (on[k] = f), location: 'https://nssharpe.github.io/colossling/sw.js' },
    async (url, o) => {
      const u = new URL(url);
      if (d.down(`${o.method} ${u.pathname}${u.search}`) === true) throw new Error('network');
      return worker.fetch(
        new Request(`http://x${u.pathname}${u.search}`, {
          ...o,
          headers: { ...o.headers, Origin: 'https://nssharpe.github.io' },
        }),
        d.srv.env,
      );
    },
    {},
  );
  d.helper = {
    postMessage: (data) => on.message({ data: structuredClone(data), waitUntil: (p) => jobs.push(p) }),
    done: () => Promise.all(jobs),
  };
}
export function page(d, js = code) {
  const module = { exports: {} },
    location = { protocol: 'https:', hostname: 'nssharpe.github.io', search: '', hash: '', pathname: '/' };
  globalThis.location ??= location; // config.js asks the page itself where it is
  // `d.down(what)` says whether the connection drops: true before the server hears it, 'after' once it has.
  const fetch = async (url, o = {}) => {
    const u = new URL(url),
      what = `${o.method} ${u.pathname}${u.search}`;
    if (d.wait) await d.wait(what);
    const cut = d.down(what);
    if (cut === true) throw new Error('network');
    const r = await worker.fetch(
      new Request(`http://x${u.pathname}${u.search}`, {
        method: o.method,
        headers: { ...o.headers, Origin: 'https://nssharpe.github.io' },
        body: o.body,
      }),
      d.srv.env,
    );
    if (cut) throw new Error('network');
    return r;
  };
  new Function('module', 'exports', 'localStorage', 'location', 'navigator', 'addEventListener', 'fetch', js)(
    module,
    module.exports,
    d.storage,
    location,
    {
      serviceWorker: {
        get controller() {
          return d.helper;
        },
      },
    },
    () => {},
    fetch,
  );
  const P = module.exports,
    { store, cloud, World } = P;
  let slot = 0,
    w = null;
  // The same steps main.js takes to start, open and save a game. `mark` is a note inside the save, to tell copies apart.
  const keep = async () => {
    const ok = store.writeSlot(slot, w.save());
    if (ok === true) await cloud.push(true);
    return ok;
  };
  P.begin = async (i, mark, agreed = 0) => {
    await cloud.settled(5000);
    if (store.changed(i, agreed)) return 'taken';
    slot = i;
    if (agreed) store.giveUp(i);
    store.openSlot(i);
    w = World.create({ seed: 7, species: 'brambuck', name: 'Moss' });
    w.s.mark = mark;
    return keep();
  };
  P.load = async (i) => {
    await cloud.pull();
    if (cloud.cloud.clash[i]) return 'choose';
    if (!store.sync().slots[i]) return 'title';
    slot = i;
    w = World.load(store.openSlot(i));
    return w.s.mark;
  };
  P.play = (mark) => {
    w.s.mark = mark;
    w.s.t += 60;
    return keep();
  };
  // The tab is closed: the game is saved here, and there's no time for anything else. What's handed to the service worker still goes.
  P.close = async (mark) => {
    if (mark) {
      w.s.mark = mark;
      w.s.t += 20;
      store.writeSlot(slot, w.save());
    }
    cloud.leave();
    await d.helper?.done();
  };
  P.world = (next) => (next ? (w = next) : w);
  P.has = (i = 0) => store.sync().slots[i]?.state.mark;
  return P;
}
// One player signed in on two computers, with a game called 'start' in the first slot.
export async function two() {
  const S = server();
  await S.invite('abc');
  const da = device(S),
    db = device(S),
    a = page(da),
    b = page(db);
  await a.cloud.join('abc', 'Kid', 'secret1');
  await a.begin(0, 'start');
  await b.cloud.signIn('kid', 'secret1');
  return { S, da, db, a, b };
}
// Both have played on without meeting, so the player has to choose.
export async function apart() {
  const t = await two();
  await t.a.load(0);
  t.da.down = () => true;
  await t.a.play('A');
  await t.b.load(0);
  await t.b.play('B');
  t.da.down = () => false;
  await t.a.cloud.pull();
  return t;
}
