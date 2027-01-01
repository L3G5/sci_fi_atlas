'use strict';
// Generated for this Pages project by tools/site.py. Only this scope's
// versioned caches and explicit static files are ever touched.
const prefix = 'sf-atlas:' + self.registration.scope + ':';
const name = prefix + '__VERSION__';
const url = (file) => new URL(file, self.registration.scope).href;
const assets = new Set(__ASSETS__.map(url));
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      const list = [...assets];
      async function download() {
        while (list.length) {
          const path = list.shift();
          // Every volume name includes a digest. Reuse immutable volumes across
          // releases so a UI update need not fetch another copy of the books.
          let response;
          if (/\/data\/(?:text|map)-[a-f0-9]{16}\.bin$/.test(path)) {
            for (const key of await caches.keys()) {
              if (!key.startsWith(prefix)) continue;
              response = await (await caches.open(key)).match(path);
              if (response) break;
            }
          }
          if (!response) response = await fetch(path, { cache: 'no-cache', credentials: 'omit' });
          if (!response.ok || response.redirected) throw Error('Missing atlas file');
          await cache.put(path, response);
        }
      }
      // If an installation fails, the last complete worker keeps serving.
      await Promise.all(Array.from({ length: 4 }, download));
    })()
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      }
      await self.clients.claim();
    })()
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('authorization')) return;
  const target = new URL(request.url);
  if (target.origin !== self.location.origin) return;
  target.hash = '';
  target.search = '';
  const file = target.href === self.registration.scope ? url('index.html') : target.href;
  if (!assets.has(file)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name);
      return (await cache.match(file)) || fetch(request);
    })()
  );
});
