// Work Orders app: keeps the app opening fast (even with weak signal) and
// receives screenshots from Android's Share menu.
const VERSION = 'wo-v11';
const SHELL = ['./', 'index.html', 'app.css?v=11', 'app.js?v=11', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/logo.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'wo-shared').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Screenshots shared from another app: stash them, then open the app's upload screen.
  if (e.request.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const form = await e.request.formData();
        const files = form.getAll('files').filter(f => f && f.size);
        const cache = await caches.open('wo-shared');
        for (const k of await cache.keys()) await cache.delete(k);
        await Promise.all(files.map((f, i) => cache.put('shared/' + i, new Response(f, {
          headers: { 'Content-Type': f.type || 'image/jpeg', 'X-Name': encodeURIComponent(f.name || 'shared-' + i + '.jpg') },
        }))));
      } catch (err) { /* open the app anyway */ }
      return Response.redirect('./?share=1', 303);
    })());
    return;
  }

  // The app's own files: use the network when there is one, the saved copy when there isn't.
  if (e.request.method === 'GET' && url.origin === location.origin) {
    // Always ask GitHub for the newest copy (skip the phone's 10-minute saved copy),
    // so app updates show up the next time it opens.
    e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  }
});
