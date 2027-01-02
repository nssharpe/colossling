// Packs the whole game into one file, so a browser can never mix old and new parts after an update.
//   dist/Colossling.html   opens with a double-click, no internet needed
//   docs/                  the same game for GitHub Pages, with what a website needs around it (web/)
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE } from '../js/config.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'),
  read = (p) => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n'),
  bundle = async (entry, more) =>
    (
      await build({
        entryPoints: [join(root, entry)],
        bundle: true,
        minify: true,
        write: false,
        charset: 'utf8',
        ...more,
      })
    ).outputFiles[0].text;
const MARK = 'build-goes-here';

// The sounds are worked out by a worker, which has to travel inside the same file.
const sounds = await bundle('js/sound/worker.js', { format: 'iife' });
const js = await bundle('js/main.js', {
  format: 'esm',
  alias: { three: join(root, 'vendor/three.module.js') },
  legalComments: 'inline',
  define: { __SOUNDS__: JSON.stringify(sounds), __BUILD__: JSON.stringify(MARK) },
});
const css = (
  await build({
    stdin: { contents: read('css/game.css'), loader: 'css' },
    minify: true,
    write: false,
    charset: 'utf8',
  })
).outputFiles[0].text.replace(
  /url\(["']?\.\.\/(fonts\/[^)"']+)["']?\)/g,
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
html = put(
  html,
  '<head>\n',
  `<head>\n<!--\nColossling\n\n${read('LICENSE').trim()}\n\n${read('THIRD-PARTY.txt').trim()}\n-->\n`,
);

// What only a website needs: a picture for when somebody shares the link, and being installable.
const site = `<link rel="canonical" href="${SITE}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-192.png">
<meta name="theme-color" content="#16323a">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Colossling">
<meta property="og:title" content="Colossling: raise something enormous">
<meta property="og:description" content="A free god game for your browser. You are the giant hand. Your creature becomes what you make it.">
<meta property="og:url" content="${SITE}">
<meta property="og:image" content="${SITE}card.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A giant hand and a friendly antlered creature as tall as the hills, over a small village.">
<meta name="twitter:card" content="summary_large_image">
`;
const page = put(html, '</head>', `${site}</head>`);
const id = createHash('sha256').update(page).digest('hex').slice(0, 12);

mkdirSync(join(root, 'dist'), { recursive: true });
mkdirSync(join(root, 'docs'), { recursive: true });
writeFileSync(join(root, 'dist/Colossling.html'), html.replaceAll(MARK, ''));
writeFileSync(join(root, 'docs/index.html'), page.replaceAll(MARK, id));
writeFileSync(join(root, 'docs/version.json'), `${JSON.stringify({ build: id })}\n`);
for (const f of ['sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask.png', 'card.jpg'])
  copyFileSync(join(root, 'web', f), join(root, 'docs', f));
console.log(`dist/Colossling.html and docs/, ${(html.length / 1024 / 1024).toFixed(2)} MB, build ${id}`);
