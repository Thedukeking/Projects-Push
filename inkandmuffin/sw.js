const CACHE = "ink-muffin-v7";
const SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./js/main.js",
  "./js/audio.js",
  "./js/tips.js",
  "./js/catalog.mjs",
  "./js/maplayout.mjs",
  "./solver.mjs",
  "./levels.mjs",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./fonts/lilita-one.woff2",
  "./art/ui/logo.webp",
  "./art/berry.webp",
  "./art/star_full.webp",
  "./art/star_empty.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== "GET") return;
  if (url.pathname.includes("/art/avatars/")) return;
  event.respondWith(
    fetch(event.request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {});
      return response;
    }).catch(() => caches.match(event.request))
  );
});
