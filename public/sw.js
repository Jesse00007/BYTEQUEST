const CACHE_NAME = 'praxis-app-v8';
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest?v=3',
  '/favicon.ico?v=3',
  '/favicon-32x32.png?v=3',
  '/favicon-16x16.png?v=3',
  '/pwa-192x192.png?v=3',
  '/pwa-512x512.png?v=3',
  '/pwa-maskable-512x512.png?v=3',
  '/apple-touch-icon.png?v=3',
  '/logo-mark.png',
  '/assets/aistudio/Gemini_Generated_Image_82qlc782qlc782ql_02479b3a.jpg',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('Precache notice:', err);
      });
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('Purging previous cache version:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Strictly intercept same-origin requests; bypass external Firebase, Google APIs, and auth
  if (url.origin !== self.location.origin) return;

  // Bypass cache completely for API routes and Vite dev scripts
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.includes('__vite') ||
    url.pathname.includes('node_modules')
  ) {
    return;
  }

  // Network-First for manifest and app icons so browser tabs & homescreens always receive icon updates immediately
  const isManifestOrIcon =
    url.pathname.endsWith('.webmanifest') ||
    url.pathname.endsWith('manifest.json') ||
    url.pathname === '/favicon.ico' ||
    url.pathname.startsWith('/favicon-') ||
    url.pathname.startsWith('/pwa-') ||
    url.pathname.startsWith('/icon') ||
    url.pathname === '/apple-touch-icon.png';

  if (isManifestOrIcon) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Network-First for HTML navigation with 2.2s fallback to cache so phones never hang on poor cellular networks
  if (event.request.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html')) {
    event.respondWith(
      new Promise((resolve) => {
        let hasResolved = false;

        const timer = setTimeout(() => {
          if (!hasResolved) {
            caches.match(event.request).then((cached) => {
              if (cached && !hasResolved) {
                hasResolved = true;
                resolve(cached);
              }
            });
          }
        }, 2200);

        fetch(event.request)
          .then((networkResponse) => {
            clearTimeout(timer);
            if (!hasResolved) {
              hasResolved = true;
              if (networkResponse && networkResponse.status === 200) {
                const clone = networkResponse.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
              }
              resolve(networkResponse);
            }
          })
          .catch(async () => {
            clearTimeout(timer);
            if (!hasResolved) {
              hasResolved = true;
              const cached = (await caches.match(event.request)) || (await caches.match('/'));
              if (cached) {
                resolve(cached);
              } else {
                resolve(
                  new Response('Offline - PRAXIS FITNESS', {
                    status: 200,
                    headers: { 'Content-Type': 'text/html' },
                  })
                );
              }
            }
          });
      })
    );
    return;
  }

  // Stale-While-Revalidate for remaining static assets (JS chunks, fonts, imagery)
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
