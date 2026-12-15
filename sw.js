/* Service worker do Champions Reborn: guarda o jogo no aparelho para abrir rápido e funcionar offline.
   Estratégia: serve o que está guardado na hora e confere em segundo plano se há versão nova;
   se houver, guarda e avisa o jogo ("NOVA VERSÃO"). */
const CACHE = 'cr-v1';
const PRECACHE = ['./jogo/champions-reborn.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(PRECACHE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function revalidate(req, cached) {
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (!res || !res.ok) return;
    const c = await caches.open(CACHE);
    const same = cached && ['etag', 'last-modified', 'content-length'].every(h => cached.headers.get(h) === res.headers.get(h));
    if (!same) {
      await c.put(req, res.clone());
      if (cached && req.mode === 'navigate' || (cached && /champions-reborn\.html$/.test(new URL(req.url).pathname))) {
        const cl = await self.clients.matchAll();
        cl.forEach(x => x.postMessage({ type: 'updated' }));
      }
    }
  } catch (e) { /* sem internet: segue com o que está guardado */ }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const cached = await c.match(req, { ignoreSearch: true });
    if (cached) { e.waitUntil(revalidate(req, cached)); return cached; }
    try {
      const res = await fetch(req);
      if (res && res.ok) c.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') { const g = await c.match('./jogo/champions-reborn.html'); if (g) return g; }
      throw err;
    }
  })());
});
