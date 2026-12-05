
/* Service Worker: офлайн после первого посещения */
const CACHE = 'trainer300-v2';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);

    await cache.addAll([
      './',
      './index.html',
      './manifest.webmanifest'
    ]);

    try {
      const response = await fetch('./precache.json', {
        cache: 'no-store'
      });

      if (response.ok) {
        const { files } = await response.json();

        await Promise.all(
          files.map((file) =>
            cache.add(file).catch(() => {})
          )
        );
      }
    } catch (_) {
      // Предварительное кеширование необязательно
    }

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter((key) => key !== CACHE)
        .map((key) => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);

  if (!sameOrigin && !font) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);

        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put('./index.html', response.clone());
        }

        return response;
      } catch (_) {
        return (
          await caches.match('./index.html') ||
          await caches.match('./')
        );
      }
    })());

    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);

    if (cached) {
      event.waitUntil((async () => {
        try {
          const response = await fetch(request);

          if (response.ok || response.type === 'opaque') {
            const cache = await caches.open(CACHE);
            await cache.put(request, response);
          }
        } catch (_) {
          // Остаёмся на кешированной версии
        }
      })());

      return cached;
    }

    try {
      const response = await fetch(request);

      if (response.ok || response.type === 'opaque') {
        const cache = await caches.open(CACHE);
        await cache.put(request, response.clone());
      }

      return response;
    } catch (_) {
      return Response.error();
    }
  })());
});
