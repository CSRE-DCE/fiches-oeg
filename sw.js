/* Service worker — Fiches terrain OEG
 * Rend l'application utilisable hors connexion après la première ouverture.
 * Stratégie pour les fichiers de l'application : "réseau d'abord, repli sur le cache".
 * Autrement dit, dès qu'il y a une connexion, la version la plus récente est TOUJOURS
 * utilisée et remplace le cache — impossible de rester bloqué sur une ancienne version
 * tant que l'appareil a du réseau au moment de l'ouverture. Le cache ne sert que de
 * secours quand il n'y a vraiment aucune connexion.
 *
 * IMPORTANT : à chaque modification des fichiers de l'application, incrémentez OEG_BUILD dans
 * version.js (seul endroit à modifier) pour que les tablettes déjà installées récupèrent la
 * nouvelle version.
 */
importScripts('./version.js');
const CACHE_VERSION = 'oeg-build-' + self.OEG_BUILD;
const APP_SHELL = [
  './organismes/organisme.js',
  './',
  './index.html',
  './styles.css',
  './charte-oeg.css',
  './fiche-guidage.css',
  './manifest.json',
  './version.js',
  './img/logo-oeg.png',
  './img/logo-oeg-20ans-fond-clair.png',
  './img/legende-schema.png',
  './img/logo-oeg-rond.png',
  './img/icone-app.svg','./img/icone-app-32.png','./img/icone-app-180.png','./img/icone-app-192.png','./img/icone-app-512.png','./img/icone-app-maskable-512.png',
  './img/bandeau-oeg.svg',
  './fonts/barlow-latin-400-normal.woff2',
  './fonts/barlow-latin-600-normal.woff2',
  './fonts/barlow-latin-700-normal.woff2',
  './fonts/barlow-condensed-latin-700-normal.woff2',
  './js/geo.js',
  './js/data.js',
  './js/icones.js','./js/pictos.js','./js/animations.js','./js/reglages.js','./js/defilement.js','./js/saisie-plus.js','./js/schema-plus.js','./img/fond-gouttes.svg',
  './js/fiche-guidage.js',
  './js/app-core.js',
  './js/suivi-el.js',
  './js/fiche-print.js',
  './js/dashboard.js',
  './js/quality.js',
  './js/quality-automation.js',
  './js/people-stations-core.js',
  './js/acces-stations.js',
  './js/crt-access.js',
  './js/stations-map.js',
  './js/sync.js',
  './js/compartiments-bio.js',
  './js/terrain.js'
];
// Chargée si disponible au moment de l'installation ; son absence ne doit jamais
// empêcher l'application de fonctionner hors-ligne.
const OPTIONAL_SHELL = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    await cache.addAll(APP_SHELL);
    await Promise.allSettled(OPTIONAL_SHELL.map(url => cache.add(url).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n !== CACHE_VERSION).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

// Permet à la page de forcer l'activation immédiate d'une nouvelle version
// (déclenché depuis js/sync.js après détection d'une mise à jour).
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
  // Numéro de version de ce service worker : la page ne se recharge que s'il diffère du sien
  // (index.html, garde-fou contre un rechargement en boucle)
  if (event.data && event.data.type === 'build' && event.ports && event.ports[0]) event.ports[0].postMessage({ build: self.OEG_BUILD });
});

function isSameOrigin(url) {
  return url.origin === self.location.origin;
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return; // les appels Drive (POST/PATCH) ne passent jamais par le cache
  const url = new URL(req.url);

  if (isSameOrigin(url)) {
    // Fichiers de l'application : réseau d'abord (toujours la version la plus fraîche
    // quand il y a du réseau), repli sur le cache uniquement hors-ligne ou en cas d'échec.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      try {
        const resp = await fetch(req, { cache: 'no-store' });
        if (resp && resp.ok) cache.put(req, resp.clone());
        return resp;
      } catch (e) {
        const cached = await cache.match(req);
        return cached || new Response('Hors-ligne : ressource non disponible.', { status: 503 });
      }
    })());
  } else {
    // Ressources externes (fond de carte, polices, API Google...) : réseau d'abord,
    // secours sur le cache si hors-ligne. On ne bloque jamais l'appli si ça échoue.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      try {
        const resp = await fetch(req);
        if (resp && resp.ok && (req.url.startsWith('https://unpkg.com/') || req.url.startsWith('https://cdn.sheetjs.com/'))) cache.put(req, resp.clone());
        return resp;
      } catch (e) {
        const cached = await cache.match(req);
        return cached || new Response('', { status: 503 });
      }
    })());
  }
});
