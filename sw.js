// Pocket Quest service worker: pre-cache every file, cache-first (PRD §11).
// Bump CACHE_VERSION on every release. The ASSETS list is rewritten by
// `npm run precache` (tools/update-precache.mjs); do not edit it by hand.
const CACHE_VERSION = 'pq-v2';

// ASSETS-START
const ASSETS = [
  "./",
  "./index.html",
  "./app.js",
  "./styles.css",
  "./manifest.webmanifest",
  "./js/classes.js",
  "./js/core.js",
  "./js/dice.js",
  "./js/fight.js",
  "./js/fx.js",
  "./js/play.js",
  "./js/screens.js",
  "./js/store.js",
  "./js/ui.js",
  "./data/adventures/dragon-jewels.json",
  "./data/adventures/index.json",
  "./data/adventures/tutu-moon-lantern.json",
  "./art/a1-bin.svg",
  "./art/a1-camp.svg",
  "./art/a1-cart.svg",
  "./art/a1-ending.svg",
  "./art/a1-garden.svg",
  "./art/a1-king.svg",
  "./art/a1-river.svg",
  "./art/a1-shop.svg",
  "./art/a1-tower.svg",
  "./art/a1-woods.svg",
  "./art/a2-basket.svg",
  "./art/a2-bridge.svg",
  "./art/a2-cave.svg",
  "./art/a2-door.svg",
  "./art/a2-dragon.svg",
  "./art/a2-market.svg",
  "./art/a2-ship.svg",
  "./art/a2-turtle.svg",
  "./art/a2-village.svg",
  "./art/a2-wall.svg",
  "./art/door-face.svg",
  "./art/foot-bird.svg",
  "./art/foot-cat.svg",
  "./art/foot-dog.svg",
  "./art/foot-goblin.svg",
  "./art/gull.svg",
  "./art/hedgehog.svg",
  "./art/hero-archer-1.svg",
  "./art/hero-archer-2.svg",
  "./art/hero-healer-1.svg",
  "./art/hero-healer-2.svg",
  "./art/hero-knight-1.svg",
  "./art/hero-knight-2.svg",
  "./art/hero-wizard-1.svg",
  "./art/hero-wizard-2.svg",
  "./art/mon-bat.svg",
  "./art/mon-crab.svg",
  "./art/mon-deckhand.svg",
  "./art/mon-grabber.svg",
  "./art/mon-grubble.svg",
  "./art/mon-king.svg",
  "./art/mother-dragon.svg",
  "./art/pip.svg",
  "./art/shell-round.svg",
  "./art/shell-triangle.svg",
  "./art/starfish.svg",
  "./art/turtle.svg",
  "./art/tutu-glow.svg",
  "./art/tutu.svg",
  "./art/word-open.svg",
  "./art/word-up.svg",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon.svg"
];
// ASSETS-END

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' }))))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const shell = await cache.match('./index.html') || await cache.match('./');
      if (shell) return shell;
    }
    try {
      return await fetch(req);
    } catch (e) {
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'skipWaiting') { self.skipWaiting(); return; }
  if (data.type === 'status') {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_VERSION);
      let cached = 0;
      for (const a of ASSETS) { if (await cache.match(a)) cached++; }
      const reply = { type: 'status', version: CACHE_VERSION, total: ASSETS.length, cached, ready: cached === ASSETS.length };
      if (event.ports && event.ports[0]) event.ports[0].postMessage(reply);
      else if (event.source) event.source.postMessage(reply);
    })());
  }
});
