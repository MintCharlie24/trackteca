// Permite abrir Trackteca sin conexión. Con red siempre se usa la versión publicada más reciente.
const CAJA = 'trackteca-1';
const BASE = ['./', 'css/app.css', 'manifest.webmanifest', 'iconos/icono.svg', ...['app', 'estado', 'modelo', 'github', 'catalogo', 'ui', 'aplicar', 'graficos', 'calculos', 'copia', 'migrar', 'aspecto', 'previo'].map((x) => `js/${x}.js`), ...['alta', 'biblioteca', 'ficha', 'calendario', 'estadisticas', 'resumen', 'deseos', 'tier', 'ajustes', 'completar', 'entrada'].map((x) => `js/vistas/${x}.js`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CAJA).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('trackteca-') && x !== CAJA).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const guardar = (r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CAJA).then((x) => x.put(e.request, c))); } return r; };
  if (u.origin === location.origin) e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(guardar).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then(guardar)));
});
