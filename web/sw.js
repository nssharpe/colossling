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
