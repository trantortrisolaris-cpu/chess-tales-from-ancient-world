/* Service worker: lets the game install as an app and run with no connection.
 * Network-first (so a new deploy is picked up as soon as you are online), cache as the fallback. */
const VERSION = 'ancient-world-v12';
const CORE = [
  "./",
  "index.html",
  "styles.css",
  "manifest.webmanifest",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "src/app.js",
  "src/audio.js",
  "src/net.js",
  "src/data/actions.js",
  "src/data/civs.js",
  "src/data/commanders.js",
  "src/data/difficulty.js",
  "src/data/history.js",
  "src/data/items.js",
  "src/data/pieceart.js",
  "src/data/pieces.js",
  "src/data/portraits.js",
  "src/data/terrain.js",
  "src/data/world.js",
  "src/engine/abilities.js",
  "src/engine/ai.js",
  "src/engine/commander.js",
  "src/engine/battle.js",
  "src/engine/board.js",
  "src/engine/campaign.js",
  "src/engine/check.js",
  "src/engine/rng.js",
  "src/engine/rules.js",
  "src/engine/skirmish.js",
  "src/i18n/i18n.js",
  "src/i18n/es.js",
  "src/i18n/fr.js",
  "src/i18n/de.js",
  "src/i18n/it.js",
  "src/i18n/pt.js"
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined); });
    })
  );
});
