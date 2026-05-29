// Empty service worker to silence 404 errors from stale localhost registrations.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', () => {
  self.clients.claim();
});
