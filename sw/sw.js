/*
 * Service worker. The build fills in the version and file list below (see vite.config.ts).
 *
 *  - App files: all cached at install, then served from cache. Launching never waits for the network.
 *  - Artwork: cache first, oldest dropped beyond a cap.
 *  - /api: not handled. The app keeps its own copy of API data in IndexedDB.
 *
 * A new version installs in the background and waits until the user taps "Update".
 */
const APP = 'app-__VERSION__';
const ART = 'art';
const FILES = __FILES__;
const ART_MAX = 400;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP).then((cache) => cache.addAll(FILES)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== APP && n !== ART).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => event.data === 'activate' && self.skipWaiting());

let stored = 0;
const saveArt = async (request, response) => {
  const cache = await caches.open(ART);
  await cache.put(request, response);
  if (++stored % 40) return;
  const keys = await cache.keys(); // oldest first
  await Promise.all(keys.slice(0, Math.max(0, keys.length - ART_MAX)).map((key) => cache.delete(key)));
};

const artwork = async (event) => {
  const hit = await caches.match(event.request, { cacheName: ART });
  if (hit) return hit;
  const response = await fetch(event.request);
  // Opaque responses count for megabytes of quota each, so only readable ones are kept.
  if (response.ok && response.type !== 'opaque') event.waitUntil(saveArt(event.request, response.clone()).catch(() => undefined));
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.hostname === 'image.tmdb.org' || url.pathname.startsWith('/api/image/')) return event.respondWith(artwork(event));
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  const key = request.mode === 'navigate' ? '/' : url.pathname;
  if (key === '/' || FILES.includes(key)) event.respondWith(caches.match(key, { cacheName: APP }).then((hit) => hit || fetch(request)));
});
