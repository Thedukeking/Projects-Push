const CACHE = 'token-counting-v1';
const ASSETS = [
  '/all-token-counting/',
  '/all-token-counting/index.html',
  '/all-token-counting/manifest.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request))
  );
});
