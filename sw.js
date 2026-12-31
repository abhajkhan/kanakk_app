// Increment the cache version whenever deployable frontend assets change.
const CACHE_NAME = 'kanakk-v12';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './css/styles.css',
  './css/motion.css',
  './js/constants.js',
  './js/features/auth.js',
  './js/features/tags.js',
  './js/features/csv.js',
  './js/features/filters.js',
  './js/features/records.js',
  './js/features/sheets.js',
  './js/features/export.js',
  './js/utils/export-report.js',
  './js/utils/export-preference.js',
  './js/utils/export-csv.js',
  './js/export/pdf.js',
  './js/export/render.js',
  './js/main.js',
  './js/services/firebase.js',
  './js/services/sync.js',
  './js/services/sheet-tags.js',
  './js/state.js',
  './js/tailwind-config.js',
  './js/ui/tag-style.js',
  './js/ui/feedback.js',
  './js/ui/more-menu.js',
  './js/ui/motion.js',
  './js/ui/sync-status.js',
  './js/utils/csv.js',
  './js/utils/format.js',
  './js/utils/date-filter.js',
  './js/utils/tags.js',
  './js/utils/record-totals.js',
  './js/utils/record-order.js',
  './js/utils/sheet-preference.js',
  './js/utils/sync-status.js',
  './js/views/calendar.js',
  './js/views/index.js',
  './js/views/list.js',
  './js/views/overview.js',
];
const ASSET_URLS = new Set(ASSETS.map(asset => new URL(asset, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS.map(asset => new Request(
        new URL(asset, self.registration.scope), { cache: 'reload' }
      ))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith('kanakk-v') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !ASSET_URLS.has(event.request.url)) return;
  event.respondWith(
    caches.open(CACHE_NAME)
      .then(cache => cache.match(event.request))
      .then(cached => cached || fetch(event.request))
  );
});
