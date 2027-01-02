// A small web server for working on the game: node tools/serve.mjs [port]. Only this computer can reach it.
import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url))),
  port = Number(process.argv[2]) || 8784,
  TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain',
  };
// Only what the game itself needs. Everything else here (saves, the save server's secrets, git) stays on the computer.
const PAGES = new Set(['', 'index.html', 'lab.html', 'titanlab.html', 'third-party.txt']),
  FOLDERS = new Set(['js', 'css', 'fonts', 'vendor', 'web', 'docs']);
const allowed = (path) => {
  const parts = path.toLowerCase().split(/[\\/]/);
  return (
    !parts.some((p) => p.startsWith('.')) &&
    (parts.length > 1 ? FOLDERS.has(parts[0]) : PAGES.has(parts[0]) || FOLDERS.has(parts[0]))
  );
};
createServer(async (ask, answer) => {
  try {
    // A page somewhere else can't borrow this server by pointing its own name at it.
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(ask.headers.host))
      throw new Error('asked for by another name');
    const home = await realpath(root);
    let file = await realpath(resolve(join(home, decodeURIComponent(new URL(ask.url, 'http://localhost').pathname))));
    if (file !== home && !file.startsWith(home + sep)) throw new Error('outside the game');
    if (!allowed(relative(home, file))) throw new Error('not for the browser');
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    answer.writeHead(200, {
      'content-type': TYPES[extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    answer.end(body);
  } catch {
    answer.writeHead(404, { 'content-type': 'text/plain' });
    answer.end('Nothing here.');
  }
})
  .on('error', (e) => {
    console.error(
      e.code === 'EADDRINUSE'
        ? `Something else is already using port ${port}. Try: node tools/serve.mjs ${port + 1}`
        : e.message,
    );
    process.exit(1);
  })
  .listen(port, '127.0.0.1', () => console.log(`Colossling is at http://localhost:${port}`));
