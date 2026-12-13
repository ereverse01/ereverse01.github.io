const V = 'wordmon-kingdom-v2';
const FILES = ['./', 'index.html', 'app.css', 'game.js', 'words.js', 'stage.js', 'lib/three.module.min.js', 'lib/addons/loaders/FontLoader.js', 'lib/addons/geometries/TextGeometry.js', 'lib/droid_sans_bold.typeface.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});
