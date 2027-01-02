// A small web server for working on the game: node tools/serve.mjs [port]. Only this computer can reach it.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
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
createServer(async (ask, answer) => {
  try {
    let file = resolve(join(root, decodeURIComponent(new URL(ask.url, 'http://localhost').pathname)));
    if (file !== root && !file.startsWith(root + sep)) throw new Error('outside the game');
    // Nothing that starts with a dot, and not the save server's secrets.
    const inside = file.slice(root.length);
    if (/[\\/](\.|server[\\/])/.test(inside)) throw new Error('not for the browser');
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
