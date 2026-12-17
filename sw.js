/* Wonder Bloom service worker — app shell cache + clean update path (v104) */
const VERSION = 'v179';
const SHELL = 'wb-shell-' + VERSION;
const ASSETS = [
  '/', '/index.html', '/styles.css?v=179', '/app.js?v=179', '/supabase.js?v=89', '/i18n.js?v=179',
  '/logo.jpg', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await Promise.all(ASSETS.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('wb-shell-') && k !== SHELL).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // never touch Supabase / fonts
  if (url.pathname.startsWith('/api/')) return;

  // navigations: network first so a new deploy always wins; cached shell offline
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        // no-store: GitHub Pages caches index.html for 10 minutes, which is how a client
        // ends up on the previous deploy right after a fix ships
        const fresh = await fetch(req, { cache: 'no-store' });
        const c = await caches.open(SHELL); c.put('/index.html', fresh.clone());
        return fresh;
      } catch (_) {
        return (await caches.match('/index.html')) || (await caches.match('/')) || Response.error();
      }
    })());
    return;
  }

  // static assets: stale-while-revalidate
  e.respondWith((async () => {
    const cached = await caches.match(req);
    const network = fetch(req).then(r => {
      if (r && r.ok) caches.open(SHELL).then(c => c.put(req, r.clone()));
      return r;
    }).catch(() => null);
    return cached || (await network) || Response.error();
  })());
});

self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = {}; }
  const title = d.title || 'Wonder Bloom Nursery';
  const body = d.body || 'فيه متابعة جديدة لطفلك';
  e.waitUntil(self.registration.showNotification(title, {
    body: body, icon: '/icon-192.png', badge: '/icon-192.png',
    tag: d.tag || 'wb-daily', data: { url: d.url || '/' }, dir: 'rtl', lang: 'ar'
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const target = (e.notification && e.notification.data && e.notification.data.url) || '/';
    for (const c of cs) { if (c.url.includes(self.location.origin)) { try { await c.focus(); } catch (_) {} if (c.navigate) { try { await c.navigate(target); } catch (_) {} } return; } }
    return self.clients.openWindow(target);
  })());
});
