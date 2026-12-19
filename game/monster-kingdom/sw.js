const V = 'wordmon-kingdom-v17';
const FILES = ['./', 'index.html', 'app.css', 'game.js', 'words.js', 'stage.js', 'mon.js', 'castle3d.js', 'minigames.js', 'fonts/jua.woff2', 'real.js', 'lib/addons/utils/BufferGeometryUtils.js', 'models/apple.bin', 'models/bat.bin', 'models/bear.bin', 'models/bee.bin', 'models/butterfly.bin', 'models/cat.bin', 'models/chick.bin', 'models/cup.bin', 'models/cupcake.bin', 'models/dog.bin', 'models/fish.bin', 'models/fox.bin', 'models/jelly.bin', 'models/ladybug.bin', 'models/lion.bin', 'models/meta.json', 'models/octopus.bin', 'models/owl.bin', 'models/penguin.bin', 'models/pig.bin', 'models/rabbit.bin', 'models/turtle.bin', 'models/whale.bin', 'lib/three.module.min.js', 'lib/addons/loaders/FontLoader.js', 'lib/addons/geometries/TextGeometry.js', 'lib/droid_sans_bold.typeface.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.json'];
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
