const CACHE_NAME = 'attendance-pwa-v1';
const PRECACHE = [
  './',
  './index.html',
  './web/styles.css',
  './web/app.js',
  './web/pwa.js',
  './web/web-model.js',
  './web/storage-adapter.js',
  './web/backup-flow.js',
  './web/manifest.webmanifest',
  './web/icons/attendance.svg',
  './config/holidays-2026.js',
  './config/holidays-2027.js',
  './config/holidays.js',
  './utils/calendar.js',
  './utils/attendance.js',
  './utils/settings.js',
  './utils/reminder.js',
  './utils/storage.js',
  './utils/month-view.js',
  './utils/backup.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (
    event.request.method !== 'GET' ||
    new URL(event.request.url).origin !== self.location.origin
  ) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => {
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        throw new Error('Offline asset unavailable');
      });
    })
  );
});
