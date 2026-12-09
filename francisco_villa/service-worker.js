const CACHE_NAME = 'oftv-fv-v2';

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll([
        './',
        './manifest.json',

        // LOGO 192 x 192 PIXELES
        'https://companygarciacorona.com.mx/francisco_villa/imagenes/escuela_francisco_villa_192x192.png',

        // LOGO 512 x 512 PIXELES
        'https://companygarciacorona.com.mx/francisco_villa/imagenes/escuela_francisco_villa_512x512.png'
      ]);
    })
  );

  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME)
          .map(k => caches.delete(k))
      )
    )
  );

  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  e.respondWith(
    caches.match(e.request).then(cached =>
      fetch(e.request)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();

            caches.open(CACHE_NAME).then(cache => {
              cache.put(e.request, copy);
            });
          }

          return res;
        })
        .catch(() => cached || caches.match('./'))
    )
  );
});
