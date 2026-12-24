/* NailyMood — service worker.
 *
 * Stratégie :
 *  - navigation (HTML) : RÉSEAU D'ABORD, cache en secours. La page arrive
 *    toujours à jour quand on est en ligne ; hors-ligne on retombe sur le shell.
 *  - assets hachés (./assets/*), icônes, modèle 3D : cache d'abord (ils ne
 *    changent jamais sous le même nom).
 *  - le reste : réseau, repli sur cache.
 *
 * Après un nouveau build : incrémenter CACHE (nailymood-v3…) pour que le
 * nouveau SW remplace l'ancien et purge les vieilles entrées.
 */
const CACHE = 'nailymood-v6';

// Volontairement relatif (`./`) : le SW doit marcher que l'app soit servie
// à la racine d'un hôte ou dans un sous-dossier.
const SHELL = './index.html';

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './apple-touch-icon.png',
];

// Le modèle pèse ~4 Mo : précaché pour que l'app marche hors-ligne dès
// l'installation. Les noms d'assets hachés (index-XXXX.js/css) ne peuvent pas
// être écrits ici : ils changent à chaque build. Ils sont donc extraits de
// index.html à l'installation — voir `cacheHashedAssets`.
const MODEL = './models/NailyMood_Hand_1024_webp.glb';

function isImmutable(url) {
  // Les assets Vite portent un hash dans leur nom : leur contenu ne change
  // jamais pour une URL donnée, donc cache-first est sans risque.
  return (
    url.pathname.includes('/assets/') ||
    url.pathname.includes('/icons/') ||
    url.pathname.endsWith('/manifest.webmanifest') ||
    url.pathname.endsWith('.glb') ||
    url.pathname.endsWith('.png')
  );
}

/**
 * Met en cache les assets hachés référencés par index.html.
 *
 * SANS ELLE, le premier chargement hors-ligne est cassé : le precache ne
 * contient que le shell (HTML, icônes, modèle), pas `assets/index-*.js` ni
 * `assets/index-*.css`. Un appareil qui installe l'app puis perd le réseau
 * avant un second chargement en ligne affichait une page blanche sans style.
 *
 * Les noms portent un hash (ils changent à chaque build), donc la liste est
 * lue dans le index.html du build et non écrite en dur.
 */
function cacheHashedAssets(cache) {
  return cache
    .add(SHELL)
    .then(() => cache.match(SHELL))
    .then((res) => (res ? res.text() : ''))
    .then((html) => {
      const urls = [...html.matchAll(/\.\/(assets\/[A-Za-z0-9._-]+\.(?:js|css))/g)].map(
        (m) => './' + m[1],
      );
      return Promise.all([...new Set(urls)].map((u) => cache.add(u).catch(() => null)));
    })
    .catch(() => null);
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all([...PRECACHE, MODEL].map((url) => cache.add(url).catch(() => null)))
        // SECOND temps : les assets hachés, une fois le shell en cache (c'est
        // lui qui porte leurs noms).
        .then(() => cacheHashedAssets(cache)),
    ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 1) Navigation : le réseau d'abord. C'est ce qui garantit qu'un déploiement
  //    est visible au premier rechargement, sans avoir à vider le cache.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(SHELL, copy));
          }
          return res;
        })
        .catch(() => caches.match(SHELL).then((hit) => hit || caches.match('./')))
    );
    return;
  }

  // 2) Assets immuables : cache d'abord, puis réseau (et on met en cache).
  if (isImmutable(url)) {
    event.respondWith(
      caches.match(req).then((hit) => {
        if (hit) return hit;
        return fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // 3) Tout le reste : réseau, repli sur le cache.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
