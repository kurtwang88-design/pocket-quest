// Pocket Quest service worker: pre-cache every file, cache-first (PRD §11).
// Bump CACHE_VERSION on every release. The ASSETS list is rewritten by
// `npm run precache` (tools/update-precache.mjs); do not edit it by hand.
const CACHE_VERSION = 'pq-v4.2.3';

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
  "./js/migrate.js",
  "./js/play.js",
  "./js/screens.js",
  "./js/store.js",
  "./js/ui.js",
  "./js/version.js",
  "./data/adventures/christmas-eve.json",
  "./data/adventures/dragon-jewels.json",
  "./data/adventures/golden-turtle.json",
  "./data/adventures/index.json",
  "./data/adventures/tutu-moon-lantern.json",
  "./data/credits.json",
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
  "./art/ally-kim.webp",
  "./art/app-icon.webp",
  "./art/bg-a1.webp",
  "./art/bg-a2.webp",
  "./art/bg-a3.webp",
  "./art/bg-a4.webp",
  "./art/bg-a5.webp",
  "./art/bg-dino.webp",
  "./art/bg-home.webp",
  "./art/buddy-pepper.webp",
  "./art/cover-a1.webp",
  "./art/cover-a2.webp",
  "./art/cover-a3.webp",
  "./art/cover-a4.webp",
  "./art/door-face.svg",
  "./art/door-face.webp",
  "./art/esc-allosaurus.webp",
  "./art/fact-a3-bridge.webp",
  "./art/fact-a3-lake.webp",
  "./art/fact-a3-puppets.webp",
  "./art/fact-a3-streets.webp",
  "./art/fact-a3-temple.webp",
  "./art/fact-a3-train.webp",
  "./art/foot-bird.svg",
  "./art/foot-bird.webp",
  "./art/foot-cat.svg",
  "./art/foot-cat.webp",
  "./art/foot-dog.svg",
  "./art/foot-dog.webp",
  "./art/foot-goblin.svg",
  "./art/foot-goblin.webp",
  "./art/fx-fog.webp",
  "./art/gull.svg",
  "./art/gull.webp",
  "./art/hedgehog.svg",
  "./art/hedgehog.webp",
  "./art/hero-archer-1.svg",
  "./art/hero-archer-2.svg",
  "./art/hero-archer-a.webp",
  "./art/hero-archer-b.webp",
  "./art/hero-healer-1.svg",
  "./art/hero-healer-2.svg",
  "./art/hero-healer-a.webp",
  "./art/hero-healer-b.webp",
  "./art/hero-knight-1.svg",
  "./art/hero-knight-2.svg",
  "./art/hero-knight-a.webp",
  "./art/hero-knight-b.webp",
  "./art/hero-wizard-1.svg",
  "./art/hero-wizard-2.svg",
  "./art/hero-wizard-a.webp",
  "./art/hero-wizard-b.webp",
  "./art/icon-club.webp",
  "./art/icon-coin.webp",
  "./art/icon-dagger.webp",
  "./art/icon-lantern.webp",
  "./art/icon-potion.webp",
  "./art/icon-rope.webp",
  "./art/icon-shield.webp",
  "./art/icon-snack.webp",
  "./art/icon-vest.webp",
  "./art/lvl-a3.webp",
  "./art/lvl-a4.webp",
  "./art/mon-bat.svg",
  "./art/mon-bat.webp",
  "./art/mon-crab.svg",
  "./art/mon-crab.webp",
  "./art/mon-deckhand.svg",
  "./art/mon-deckhand.webp",
  "./art/mon-fogknight.webp",
  "./art/mon-fogsprite.webp",
  "./art/mon-frostwolf.webp",
  "./art/mon-grabber.svg",
  "./art/mon-grabber.webp",
  "./art/mon-grubble.svg",
  "./art/mon-grubble.webp",
  "./art/mon-grumpkin.webp",
  "./art/mon-gumdrop.webp",
  "./art/mon-honkrat.webp",
  "./art/mon-iceknight.webp",
  "./art/mon-king.svg",
  "./art/mon-king.webp",
  "./art/mon-madamemist.webp",
  "./art/mon-puppetdragon.webp",
  "./art/mon-snowballimp.webp",
  "./art/mon-snowgoblin.webp",
  "./art/mother-dragon.svg",
  "./art/mother-dragon.webp",
  "./art/npc-auntielan.webp",
  "./art/npc-banhmi.webp",
  "./art/npc-gingerbread.webp",
  "./art/npc-goldenturtle.webp",
  "./art/npc-grilllady.webp",
  "./art/npc-grumpkin.webp",
  "./art/npc-holly.webp",
  "./art/npc-madamemist.webp",
  "./art/npc-mrfrosty.webp",
  "./art/npc-mrsclaus.webp",
  "./art/npc-penguinpete.webp",
  "./art/npc-tealady.webp",
  "./art/npc-teu.webp",
  "./art/pip.svg",
  "./art/pip.webp",
  "./art/pz-a3-lantern.webp",
  "./art/pz-a3-ring.webp",
  "./art/pz-a3-sweets.webp",
  "./art/pz-a4-ball.webp",
  "./art/pz-a4-choc.webp",
  "./art/pz-a4-key-circle.webp",
  "./art/pz-a4-key-diamond.webp",
  "./art/pz-a4-key-star.webp",
  "./art/pz-a4-key-triangle.webp",
  "./art/pz-a4-kite.webp",
  "./art/pz-a4-lolly.webp",
  "./art/pz-a4-star.webp",
  "./art/pz-a4-teddy.webp",
  "./art/shell-round.svg",
  "./art/shell-round.webp",
  "./art/shell-triangle.svg",
  "./art/shell-triangle.webp",
  "./art/starfish.svg",
  "./art/starfish.webp",
  "./art/sticker-a3s1.webp",
  "./art/sticker-a3s2.webp",
  "./art/sticker-a3s3.webp",
  "./art/sticker-a3s4.webp",
  "./art/sticker-a3s5.webp",
  "./art/sticker-a3s6.webp",
  "./art/sticker-a4s1.webp",
  "./art/sticker-a4s2.webp",
  "./art/sticker-a4s3.webp",
  "./art/sticker-a4s4.webp",
  "./art/sticker-a4s5.webp",
  "./art/sticker-a4s6.webp",
  "./art/sticker-a4s7.webp",
  "./art/sticker-batChaser.webp",
  "./art/sticker-crabWrangler.webp",
  "./art/sticker-dragonFriend.webp",
  "./art/sticker-footprint.webp",
  "./art/sticker-magicReader.webp",
  "./art/sticker-moonHero.webp",
  "./art/sticker-patternStar.webp",
  "./art/sticker-shapeMaster.webp",
  "./art/turtle.svg",
  "./art/turtle.webp",
  "./art/tutu-brave.webp",
  "./art/tutu-glow.svg",
  "./art/tutu-glow.webp",
  "./art/tutu-happy.webp",
  "./art/tutu-sleepy.webp",
  "./art/tutu-talking.webp",
  "./art/tutu-wet.webp",
  "./art/tutu.svg",
  "./art/word-fast.webp",
  "./art/word-hot.webp",
  "./art/word-light.webp",
  "./art/word-look.webp",
  "./art/word-make.webp",
  "./art/word-open.svg",
  "./art/word-open.webp",
  "./art/word-read.webp",
  "./art/word-slide.webp",
  "./art/word-snow.webp",
  "./art/word-splash.webp",
  "./art/word-stop.webp",
  "./art/word-up.svg",
  "./art/word-up.webp",
  "./art/word-wait.webp",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon.svg"
];
// ASSETS-END

// The app shell (code, data, icons) is cached at install; pictures fill in afterwards
// (update-spec §9), so a first install opens within seconds.
const isArt = (a) => a.startsWith('./art/');
const SHELL = ASSETS.filter((a) => !isArt(a));
const ART = ASSETS.filter(isArt);
const req = (a) => new Request(a, { cache: 'reload' });

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    const older = (await caches.keys()).some((k) => k !== CACHE_VERSION);
    // First install: shell only, art in the background. Update: everything, so the switch is never half-done.
    await cache.addAll((older ? ASSETS : SHELL).map(req));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const r = event.request;
  if (r.method !== 'GET') return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_VERSION);
    const hit = await cache.match(r, { ignoreSearch: true });
    if (hit) return hit;
    if (r.mode === 'navigate') {
      const shell = await cache.match('./index.html') || await cache.match('./');
      if (shell) return shell;
    }
    try {
      return await fetch(r);
    } catch (e) {
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});

let filling = null;
async function fillSome(cache, missing) { // cache up to 12 missing files per status call
  if (filling) return filling;
  filling = Promise.all(missing.slice(0, 12).map((a) => fetch(req(a)).then((res) => (res.ok ? cache.put(a, res) : null)).catch(() => null)))
    .finally(() => { filling = null; });
  return filling;
}

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'skipWaiting') { self.skipWaiting(); return; }
  if (data.type === 'status') {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const missing = [];
      for (const a of ASSETS) { if (!(await cache.match(a))) missing.push(a); }
      if (missing.length && data.fill !== false) await fillSome(cache, missing);
      let cached = 0;
      for (const a of ASSETS) { if (await cache.match(a)) cached++; }
      const artCached = ART.filter((a) => !missing.includes(a)).length;
      const reply = { type: 'status', version: CACHE_VERSION, total: ASSETS.length, cached, artTotal: ART.length, artCached, ready: cached === ASSETS.length };
      if (event.ports && event.ports[0]) event.ports[0].postMessage(reply);
      else if (event.source) event.source.postMessage(reply);
    })());
  }
});
