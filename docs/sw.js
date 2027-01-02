// Keeps the last copy of the game that was fetched, so it opens with no internet. Online, the newest one always wins.
const KEPT = 'colossling-page',
  PARTS = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(KEPT).then((c) => c.addAll(PARTS.map((p) => new Request(p, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const q = e.request,
    url = new URL(q.url),
    home = new URL('./', self.location);
  if (q.method !== 'GET' || url.origin !== home.origin || !url.pathname.startsWith(home.pathname)) return;
  if (url.pathname.endsWith('version.json')) return; // the question "is there a newer one?" has to reach the internet
  const key = q.mode === 'navigate' ? home.href : q.url;
  e.respondWith(
    fetch(q)
      .then((r) => {
        if (r.ok) {
          const copy = r.clone();
          e.waitUntil(caches.open(KEPT).then((c) => c.put(key, copy)));
        }
        return r;
      })
      .catch(async () => (await caches.match(key)) || Response.error()),
  );
});
// The last stretch of play, handed over by a page that's closing (js/cloud.js, `leave`). It's sent the way the page would have.
self.addEventListener('message', (e) => {
  if (e.data?.send) e.waitUntil(send(e.data).catch(() => {}));
});
async function send({ send: url, token, text, rest }) {
  const squeezed = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip')),
    b = new Uint8Array(await new Response(squeezed).arrayBuffer());
  let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ ...rest, body: btoa(s) }),
  });
}
