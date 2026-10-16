// Minimal offline cache for the Zuru Tanzania web app.
// Note: Vite's build output is named with hashes, so we only cache based on
// whatever the build actually emits and let the runtime cache API fill in.
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    self.clients.claim().then(() => self.registration.unregister().catch(() => {})),
  );
});

// Known shell entries from a fresh `vite build` — path-only so it works even if
// the exact name changes between builds.
const ASSETS = [];
const PRECACHE = ['/'];

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  // Never swallow API errors; only cache same-origin GETs.
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // API routes are short-lived and should always hit the network (offline the
  // API will naturally fail), so we do not blindly cache them.
  if (url.pathname.startsWith('/api/')) return;

  // Static assets from the build.
  if (url.pathname.startsWith('/assets/') || url.pathname === '/' || url.pathname.startsWith('/precache/')) {
    event.respondWith(caches.open('zuru-static-v1').then((cache) => cache.match(request).then((res) => res || fetch(request).then((res) => {
      if (res && res.status === 200) cache.put(request, res.clone());
      return res;
    }))));
    return;
  }

  // Everything else (pages, fonts) is a candidate for the cache-first store.
  event.respondWith(caches.open('zuru-pages-v1').then((cache) => cache.match(request).then((res) => res || fetch(request).then((res) => {
    if (res && res.status === 200) cache.put(request, res.clone());
    return res;
  }))));
});
