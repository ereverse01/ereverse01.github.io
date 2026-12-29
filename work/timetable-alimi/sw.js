// 시간표 알리미 — 인터넷이 없거나 늦게 붙어도 화면이 뜨도록 화면 파일을 이 PC에 저장해 둡니다.
// 시간표·메모·명렬은 여기서 다루지 않음 (화면이 localStorage에 따로 저장)
const CACHE = 'alimi-v1', PAGE = './index.html', WAIT = 3000;

// 화면과 그 화면이 쓰는 .js를 한 벌로 저장. 하나라도 못 받으면 예전 한 벌을 그대로 둠
async function keep(res) {
  const html = await res.clone().text(), cache = await caches.open(CACHE);
  const urls = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => new URL(m[1], registration.scope).href);
  if (!urls.length) return;   // 와이파이 로그인 화면처럼 알리미가 아닌 것은 저장하지 않음
  const files = await Promise.all(urls.map(async u => {
    const r = await fetch(u, { cache: 'no-cache' });
    if (!r.ok || !/javascript/.test(r.headers.get('content-type') || '')) throw new Error(u);
    return r;
  }));
  await Promise.all(files.map((r, i) => cache.put(urls[i], r)));
  await cache.put(PAGE, res);
  for (const q of await cache.keys()) if (q.url !== new URL(PAGE, registration.scope).href && !urls.includes(q.url)) await cache.delete(q);
}

self.addEventListener('install', e => {
  e.waitUntil(fetch(PAGE, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('page'); return keep(r); }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // 같은 주소(ereverse01.github.io)의 다른 앱 저장본은 건드리지 않음
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('alimi-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url), base = new URL(registration.scope);
  if (req.method !== 'GET' || url.origin !== base.origin) return;
  const name = url.pathname.startsWith(base.pathname) ? url.pathname.slice(base.pathname.length) : null;
  // 첫 화면: 인터넷이 되면 최신 것, 안 되거나 3초 안에 답이 없으면 저장해 둔 것
  if (req.mode === 'navigate' && (name === '' || name === 'index.html')) {
    const net = fetch(req);
    e.waitUntil(net.then(r => r.ok && !r.redirected ? keep(r.clone()) : null).catch(() => {}));
    e.respondWith((async () => {
      const old = await caches.match(PAGE, { cacheName: CACHE });
      if (!old) return net;
      try {
        const r = await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('늦음')), WAIT))]);
        return r.ok && !r.redirected ? r : old;
      } catch (err) { return old; }
    })());
    return;
  }
  // 화면이 쓰는 .js: 저장해 둔 것 먼저 (고치면 index.html의 ?v= 숫자를 올릴 것)
  if (name && /^[\w-]+\.js$/.test(name) && name !== 'sw.js') e.respondWith(caches.match(req, { cacheName: CACHE }).then(hit => hit || fetch(req)));
});
