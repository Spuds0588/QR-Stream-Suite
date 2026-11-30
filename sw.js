/* QR Stream Suite service worker — offline shell + Android share-target intercept. */
const V = 'qrs-v8';
const SHARE = 'qrs-share';
/* `cast.html` is deliberately absent: it is a page people open once on a second screen, and a
 *  precached copy there would keep serving an old build. Navigations are network-first, so it
 *  still works offline after the first visit. */
const SHELL = ['./', './about.html', './peer.html', './manifest.json', './icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== V && k !== SHARE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Android share sheet: stash the file in the Cache API, then open the app.
  if (req.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith(handleShare(req));
    return;
  }
  if (req.method !== 'GET') return;

  // Navigations: network first so a new deploy is picked up, cache as the offline fallback.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => (caches.open(V).then((c) => c.put(req, res.clone())), res))
        .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./'))),
    );
    return;
  }

  // Assets and language packs: cache first, remember what was fetched.
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) caches.open(V).then((c) => c.put(req, res.clone()));
          return res;
        }),
    ),
  );
});

async function handleShare(req) {
  const data = await req.formData();
  const cache = await caches.open(SHARE);
  const files = [...data.values()].filter((v) => typeof v === 'object' && 'name' in v);
  for (const f of files) await cache.put(new Request(`./shared/${encodeURIComponent(f.name)}`), new Response(f));
  console.log('[SW] share received', files.map((f) => f.name));
  return Response.redirect(new URL(files.length > 1 ? './?shared=1&multi=1' : './?shared=1', self.registration.scope).href, 303);
}
