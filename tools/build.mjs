// Packs the whole game into one file: dist/Colossling.html opens with a double-click, and docs/index.html is the
// same file for GitHub Pages. One file, so a browser can never mix old and new parts after an update.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'),
  read = (p) => readFileSync(join(root, p), 'utf8');
// The sounds are worked out by a worker, which has to travel inside the same file.
const sounds = (
  await build({
    entryPoints: [join(root, 'js/sound/worker.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    write: false,
    charset: 'utf8',
  })
).outputFiles[0].text;
const js = (
  await build({
    entryPoints: [join(root, 'js/main.js')],
    bundle: true,
    minify: true,
    format: 'esm',
    write: false,
    alias: { three: join(root, 'vendor/three.module.js') },
    legalComments: 'inline',
    charset: 'utf8',
    define: { __SOUNDS__: JSON.stringify(sounds) },
  })
).outputFiles[0].text;
const css = read('css/game.css').replace(
  /url\(\.\.\/(fonts\/[^)]+)\)/g,
  (_, p) => `url(data:font/woff2;base64,${readFileSync(join(root, p)).toString('base64')})`,
);
const put = (html, from, to) => {
  if (!html.includes(from)) throw new Error(`index.html is missing: ${from}`);
  return html.replace(from, () => to);
};
let html = read('index.html').replace(/<script type="importmap">.*?<\/script>\n/s, '');
html = put(html, '<link rel="stylesheet" href="./css/game.css">', `<style>\n${css}</style>`);
html = put(
  html,
  '<script type="module" src="./js/main.js"></script>',
  `<script type="module">${js.replace(/<\/script/g, '<\\/script')}</script>`,
);
for (const [dir, name] of [
  ['dist', 'Colossling.html'],
  ['docs', 'index.html'],
]) {
  mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, dir, name), html);
}
console.log(`dist/Colossling.html, ${(html.length / 1024 / 1024).toFixed(2)} MB`);
