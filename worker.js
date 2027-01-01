'use strict';
// Generated for this Pages project by tools/site.py. Only this scope's
// versioned caches and explicit static files are ever touched.
const prefix = 'sf-atlas:' + self.registration.scope + ':';
const name = prefix + 'ddf32524e04af9f14de2';
const url = (file) => new URL(file, self.registration.scope).href;
const assets = new Set([
  "app/art.js",
  "app/base.js",
  "app/browse.js",
  "app/collection.js",
  "app/config.js",
  "app/controls.css",
  "app/drive.js",
  "app/events.js",
  "app/filters.js",
  "app/find.js",
  "app/guides.js",
  "app/history.js",
  "app/library.js",
  "app/loader.js",
  "app/map.js",
  "app/portable.js",
  "app/read.js",
  "app/routes.js",
  "app/storage.js",
  "app/style.css",
  "app/sync.js",
  "app/tabs.js",
  "assets/fflate.js",
  "assets/fonts/display.woff2",
  "assets/fonts/mono.woff2",
  "assets/fonts/ui.woff2",
  "data/catalogue.json",
  "data/map-0a963e9ca235e043.bin",
  "data/map-0b9a9d85a1ccd07b.bin",
  "data/map-222be1697338035f.bin",
  "data/map-3b85c6dd7a768114.bin",
  "data/map-508fc591dc944eb8.bin",
  "data/map-8278e65ec1682e6c.bin",
  "data/map-84daa706555f3f62.bin",
  "data/map-87bfd72d7bd19b7c.bin",
  "data/map-abb7ec5dc0d0c07e.bin",
  "data/map-c388cc4c096393de.bin",
  "data/map-cb584db2139bfe59.bin",
  "data/map-edb1c0a9778add82.bin",
  "data/map-f1773134addd6855.bin",
  "data/text-05154e86b2115f06.bin",
  "data/text-05bd1abdd80ea8ea.bin",
  "data/text-07ffdf4e560e1b24.bin",
  "data/text-0a48cf7a937b1971.bin",
  "data/text-169703c15c82a900.bin",
  "data/text-16b78901a8add44e.bin",
  "data/text-1f190af6863b38e7.bin",
  "data/text-22e7a8645a122410.bin",
  "data/text-284b7eb67b5f3366.bin",
  "data/text-2a3221b0b8ba0649.bin",
  "data/text-2af6651eff6c27a8.bin",
  "data/text-2d834f10f0795a0f.bin",
  "data/text-3942b0eb07dd6e58.bin",
  "data/text-3accebaa8e2cc861.bin",
  "data/text-3be61b186668c02b.bin",
  "data/text-3f5b64e63b17d097.bin",
  "data/text-43ce389d69d7a1c3.bin",
  "data/text-4948527aeb0feb40.bin",
  "data/text-4993c50e42d12ace.bin",
  "data/text-4c3b70f11fa47bad.bin",
  "data/text-51f501ad5e3e0d4c.bin",
  "data/text-5b503948b91bd3d5.bin",
  "data/text-5e6a252a3f99d41b.bin",
  "data/text-63249ad0fbabde86.bin",
  "data/text-65c45d61c83641f5.bin",
  "data/text-667b9c4a83b572c8.bin",
  "data/text-6839cca8ba42eee5.bin",
  "data/text-6a13610fae3eb1db.bin",
  "data/text-6b7cbc2222a46164.bin",
  "data/text-6e7dbe828849fe8c.bin",
  "data/text-713403880f95ab86.bin",
  "data/text-72f7195355d7f035.bin",
  "data/text-7693b05b4ed6c7cd.bin",
  "data/text-78e785d5539de34c.bin",
  "data/text-7b18e16486e1b335.bin",
  "data/text-82c2880bd698d2ee.bin",
  "data/text-85fc3062156546ad.bin",
  "data/text-8b4a234a9b532f5f.bin",
  "data/text-8ebfbe2023b355d7.bin",
  "data/text-90dc9f51799472b4.bin",
  "data/text-940e7218c806997a.bin",
  "data/text-97eeb3d43e0746d6.bin",
  "data/text-9c7e78167945d3cc.bin",
  "data/text-a14ad5d3249e7517.bin",
  "data/text-a68eb6e4beab256d.bin",
  "data/text-ab7c6a7bb0f1949d.bin",
  "data/text-ac9f73483154f8a8.bin",
  "data/text-aef2f0a5ad2ddfda.bin",
  "data/text-af983d14c897a277.bin",
  "data/text-b1122a3db5586c9d.bin",
  "data/text-b39063fb50984c58.bin",
  "data/text-bc34c9586561acdc.bin",
  "data/text-be551549a50e3603.bin",
  "data/text-cd63b61124d5f05d.bin",
  "data/text-d0d57dd9387d089d.bin",
  "data/text-d2dda71616207f02.bin",
  "data/text-d2fca581008f7585.bin",
  "data/text-d59701e6ef109581.bin",
  "data/text-d774f33a2d8ed4ce.bin",
  "data/text-d7dff6e85a78fadb.bin",
  "data/text-da4d71b16f9a7da3.bin",
  "data/text-dfa0ce0f512bad2e.bin",
  "data/text-e12733cc21c1b88c.bin",
  "data/text-e44d735dbeebb002.bin",
  "data/text-e867cef6f41e35a0.bin",
  "data/text-faab5d7b46ef1573.bin",
  "icon-192.png",
  "icon-512.png",
  "icon.svg",
  "index.html",
  "manifest.webmanifest",
  "privacy.html"
].map(url));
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
