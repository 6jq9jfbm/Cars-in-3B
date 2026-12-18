/**
 * Cars in 3B service worker — deliberately conservative.
 *
 * Strategy: NETWORK-FIRST for the app shell (HTML/CSS/JS/manifest),
 * cache only as an offline fallback. Online players therefore always
 * get the newest deploy on the very next load; the cache can never
 * lock anyone into an old version. This mirrors the must-revalidate
 * policy in _headers.
 *
 * Game artwork (~50MB under public/assets) is never intercepted or
 * cached here — those requests go straight to the network / HTTP
 * cache exactly as before.
 *
 * Bump CACHE_VERSION when the shell file list changes; activate
 * deletes every older cache.
 */

const CACHE_VERSION = 'cars3b-shell-v1';

// Precached so a first offline open still boots. Kept tiny on purpose:
// entry HTML + manifest + icon. JS/CSS modules are runtime-cached by
// the fetch handler below as they load (their URLs carry ?v= pins).
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function isShellRequest(url) {
  const p = url.pathname;
  return p.endsWith('/') ||
    p.endsWith('/index.html') ||
    p.endsWith('/manifest.webmanifest') ||
    p.endsWith('/icon.svg') ||
    p.includes('/src/') ||
    p.includes('/styles/');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  // Same-origin shell only. Images, cross-origin requests, and the
  // model-data shards under /src/data/ bypass the worker entirely,
  // so the cache stays a small shell instead of growing with data.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/src/data/')) return;
  if (!isShellRequest(url)) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_VERSION)
            .then((cache) => cache.put(req, copy))
            .catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: false })
          .then((hit) => hit || caches.match('./index.html'))
      )
  );
});
