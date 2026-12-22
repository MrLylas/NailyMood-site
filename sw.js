/* NailyMood — service worker.
 *
 * Cache-first pour le shell, les assets hachés et le modèle 3D, avec
 * `addAll` tolérant : un asset manquant n'annule pas l'install.
 *
 * Après un nouveau build : incrémenter CACHE (nailymood-v2…) pour que le
 * nouveau SW remplace l'ancien et purge les vieilles entrées.
 */
const CACHE = 'nailymood-v2';

// Volontairement relatif (`./`) : le SW doit marcher que l'app soit servie
// à la racine d'un hôte ou dans un sous-dossier.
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
// l'installation. Les noms d'assets hachés sont ajoutés par le shell
// (index.html) — voir `cacheHashedAssets`.
const MODEL = './models/NailyMood_Hand_1024_webp.glb';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all([...PRECACHE, MODEL].map((url) => cache.add(url).catch(() => null)))
    )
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

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;

      return fetch(req)
        .then((res) => {
          if (!res || res.status !== 200 || res.type === 'opaque') return res;
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => {
          // Navigation hors-ligne : on retombe sur le shell.
          if (req.mode === 'navigate') return caches.match('./index.html');
          return undefined;
        });
    })
  );
});
