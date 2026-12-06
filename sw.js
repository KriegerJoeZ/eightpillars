// Service worker : met l'appli en cache pour qu'elle marche hors ligne.
// Changer CACHE quand la liste des fichiers change.
// Les tableaux (art/) vont dans un cache à part, ART_CACHE : une image n'y entre qu'une fois tirée
// (l'appli la demande à ce moment-là) ; seule l'image de la présentation est mise en cache d'office.
const CACHE = 'eight-pillars-v24';
// Changer le numéro si des fichiers de art/ sont remplacés (l'appli remet alors en cache ceux qui sont tirés).
const ART_CACHE = 'eight-pillars-art-1';
const TOUR_ART = 'art/hokusai-wave.webp';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/util.js',
  'js/model.js',
  'js/i18n.js',
  'js/store.js',
  'js/paul.js',
  'js/chart.js',
  'js/icons.js',
  'js/editor.js',
  'js/settings.js',
  'js/toast.js',
  'js/tour.js',
  'js/views/today.js',
  'js/views/grid.js',
  'js/views/progress.js',
  'js/views/collection.js',
  'js/cards.js',
  'js/catalog.js',
  'js/art-text.js',
  'js/art.js',
  'js/guide.js',
  'js/setup.js',
  'js/compose.js',
  'js/backdrop.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
];

// Adresses absolues des fichiers de l'appli (marche aussi dans un sous-dossier, ex. GitHub Pages).
const ABS = new Set(ASSETS.map((a) => new URL(a, self.location).href));

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' }))))
      .then(() => caches.open(ART_CACHE))
      .then((c) => c.add(TOUR_ART).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('eight-pillars-') && k !== CACHE && k !== ART_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour toujours servir la dernière version), avec repli sur le cache
// hors ligne ou si le réseau tarde plus de 3 s. Chaque réponse réussie met le cache à jour.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // Tableaux : fichiers qui ne changent pas, servis depuis le cache s'ils y sont.
  if (/\/art\/(thumbs\/)?[^/]+\.webp$/.test(url.pathname)) {
    e.respondWith(
      caches.open(ART_CACHE).then((c) =>
        c.match(req, { ignoreSearch: true }).then(
          (hit) =>
            hit ||
            fetch(new Request(req, { cache: 'no-cache' })).then((res) => {
              if (res.ok) c.put(req, res.clone());
              return res;
            })
        )
      )
    );
    return;
  }
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const key = req.mode === 'navigate' ? 'index.html' : req;
      const network = fetch(req.mode === 'navigate' ? new Request(url.href, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' })).then((res) => {
        if (res.ok && (req.mode === 'navigate' || ABS.has(url.origin + url.pathname))) cache.put(key, res.clone());
        return res;
      });
      const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
      try {
        const res = await Promise.race([network, timeout]);
        if (res) return res;
      } catch (err) {
        /* hors ligne */
      }
      const hit = await cache.match(key, { ignoreSearch: true });
      return hit || network.catch(() => Response.error());
    })()
  );
});
