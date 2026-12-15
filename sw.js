// Canasta 5 Pro offline support: newest version when online, saved copy when not.
const cacheName = 'canasta-v5';
const assets = ['./', './index.html', './manifest.json'];
const icons = ['./icon-192.png', './icon-512.png']; // nice to have: offline still works without them

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(cacheName).then(c => c.addAll(assets).then(() => Promise.allSettled(icons.map(i => c.add(i))))));
});

// Only removes this app's old caches; other apps on the same site are left alone.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('canasta-') && k !== cacheName).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request, { cache: 'no-cache' }).then(res => {
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    });
    if (!saved) return fresh;
    // Weak signal: fall back to the saved copy after 3 seconds.
    const wait = new Promise(r => setTimeout(() => r(saved), 3000));
    return Promise.race([fresh.then(r => r.ok ? r : saved).catch(() => saved), wait]);
  })());
});
