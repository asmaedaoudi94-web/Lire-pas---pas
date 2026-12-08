// Service worker : garde l'appli dans la tablette pour qu'elle marche même sans wifi.
const VERSION = '__VERSION__';
const FICHIERS = __FICHIERS__;
self.addEventListener('install', ev => {
  ev.waitUntil(caches.open('lpap-' + VERSION).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lpap-') && !k.startsWith('lpap-modele') && k !== 'lpap-' + VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', ev => {
  const u = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || u.origin !== location.origin) return;
  ev.respondWith(caches.match(ev.request, { ignoreSearch: true }).then(r => r || fetch(ev.request)));
});
