// Newest pages first, saved copy when there is no network. Records are never saved here.
const C = 'mihy-2', FILES = ['./', 'styles.css', 'manifest.webmanifest', 'icons/icon-192.png', 'fonts/hind-latin-400.woff2', 'fonts/hind-latin-500.woff2', 'fonts/outfit-latin-500.woff2', ...['app', 'engine', 'store', 'kit', 'charts', 'art', 'words', 'camera', 'passenger', 'staff', 'ops', 'care', 'hr', 'manage'].map(f => `ui/${f}.js`), ...['time', 'reference', 'rules', 'access', 'actions', 'reports', 'sample', 'names', 'viplist', 'sheet', 'pdf', 'logo'].map(f => `core/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(C).then(x => x.put(e.request, c))); } return r; }).catch(async () => await caches.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch {} e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.some(c => c.focused) ? null : self.registration.showNotification('May I Help You', { body: d.text || 'You have a new alert', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag }))); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('./'))); });
