// Service worker : tout le jeu est mis en cache au premier chargement,
// ensuite l'app s'ouvre sans réseau. Version = empreinte des fichiers.
const VERSION = 'cartes-93ee80253d';
const FILES = ["./", "apple-touch-icon.png", "back.jpg", "cards/04-mask.png", "cards/04.jpg", "cards/05-mask.png", "cards/05.jpg", "cards/06-mask.png", "cards/06.jpg", "cards/07-mask.png", "cards/07.jpg", "cards/08-mask.png", "cards/08.jpg", "cards/09-mask.png", "cards/09.jpg", "cards/10-mask.png", "cards/10.jpg", "cards/11-mask.png", "cards/11.jpg", "cards/12-mask.png", "cards/12.jpg", "cards/13-mask.png", "cards/13.jpg", "cards/14-mask.png", "cards/14.jpg", "cards/15-mask.png", "cards/15.jpg", "cards/16-mask.png", "cards/16.jpg", "cards/17-mask.png", "cards/17.jpg", "cards/18-mask.png", "cards/18.jpg", "cards/19-mask.png", "cards/19.jpg", "cards/20-mask.png", "cards/20.jpg", "cards/21-mask.png", "cards/21.jpg", "cards/22-mask.png", "cards/22.jpg", "cards/23-mask.png", "cards/23.jpg", "cards/24-mask.png", "cards/24.jpg", "cards/25-mask.png", "cards/25.jpg", "cards/26-mask.png", "cards/26.jpg", "cards/27-mask.png", "cards/27.jpg", "cards/28-mask.png", "cards/28.jpg", "cards/29-mask.png", "cards/29.jpg", "cards/30-mask.png", "cards/30.jpg", "cards/31-mask.png", "cards/31.jpg", "cards/32-mask.png", "cards/32.jpg", "cards/33-mask.png", "cards/33.jpg", "cards/34-mask.png", "cards/34.jpg", "cards/35-mask.png", "cards/35.jpg", "cards/36-mask.png", "cards/36.jpg", "cards/37-mask.png", "cards/37.jpg", "cards/38-mask.png", "cards/38.jpg", "cards/39-mask.png", "cards/39.jpg", "cards/40-mask.png", "cards/40.jpg", "cards/41-mask.png", "cards/41.jpg", "cards/42-mask.png", "cards/42.jpg", "cards/43-mask.png", "cards/43.jpg", "cards/44-mask.png", "cards/44.jpg", "cards/45-mask.png", "cards/45.jpg", "favicon-32.png", "favicon.ico", "icon-192.png", "icon-512.png", "index.html", "manifest.webmanifest", "thumbs/04.jpg", "thumbs/05.jpg", "thumbs/06.jpg", "thumbs/07.jpg", "thumbs/08.jpg", "thumbs/09.jpg", "thumbs/10.jpg", "thumbs/11.jpg", "thumbs/12.jpg", "thumbs/13.jpg", "thumbs/14.jpg", "thumbs/15.jpg", "thumbs/16.jpg", "thumbs/17.jpg", "thumbs/18.jpg", "thumbs/19.jpg", "thumbs/20.jpg", "thumbs/21.jpg", "thumbs/22.jpg", "thumbs/23.jpg", "thumbs/24.jpg", "thumbs/25.jpg", "thumbs/26.jpg", "thumbs/27.jpg", "thumbs/28.jpg", "thumbs/29.jpg", "thumbs/30.jpg", "thumbs/31.jpg", "thumbs/32.jpg", "thumbs/33.jpg", "thumbs/34.jpg", "thumbs/35.jpg", "thumbs/36.jpg", "thumbs/37.jpg", "thumbs/38.jpg", "thumbs/39.jpg", "thumbs/40.jpg", "thumbs/41.jpg", "thumbs/42.jpg", "thumbs/43.jpg", "thumbs/44.jpg", "thumbs/45.jpg"];

// fichiers qui peuvent changer d'une version à l'autre : toujours retéléchargés
const MUTABLE = ["./", "index.html", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "favicon.ico", "favicon-32.png"];

self.addEventListener('install', e => {
  // fichier par fichier, par petits lots : un échec isolé ne bloque plus toute l'installation.
  // Les cartes, miniatures et dos ne changent jamais : on les reprend de l'ancien cache au lieu de les retélécharger.
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    for (let i = 0; i < FILES.length; i += 6) {
      await Promise.all(FILES.slice(i, i + 6).map(async f => {
        if (await c.match(f)) return;
        if (!MUTABLE.includes(f)) {
          const old = await caches.match(f);
          if (old) { await c.put(f, old); return; }
        }
        try { const r = await fetch(f, { cache: 'reload' }); if (r.ok) await c.put(f, r); } catch (err) {}
      }));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // la liste sert seulement à vérifier le cache : le service worker la connaît déjà, pas besoin du réseau
  if (req.url.endsWith('sw-files.json')) { e.respondWith(new Response(JSON.stringify(FILES), { headers: { 'Content-Type': 'application/json' } })); return; }
  e.respondWith(
    caches.open(VERSION).then(async c => {
      const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('./') : null);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      } catch { return Response.error(); }
    })
  );
});
