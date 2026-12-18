/* Wonder Bloom — no cached shell.
   Browser-only site: the worker keeps push notifications alive but never caches a
   response, so every load comes from the network and an already-installed copy
   stops serving a stale shell on its first load after this deploy. */
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (_) {}
    try { await self.clients.claim(); } catch (_) {}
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
