/* KONBOT · sw.js — guarda el juego en el teléfono para que funcione sin internet.
   Cuando cambies cualquier archivo, sube el número de VERSION para que los jugadores reciban la nueva. */
const VERSION = 'konbot-1';
const ARCHIVOS = ['./', 'index.html', 'python.js', 'mundo.js', 'misiones.js', 'motor3d.js', 'sonido.js', 'juego.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => {
    if (res.ok && (new URL(e.request.url).origin === location.origin || /fonts\.(googleapis|gstatic)\.com/.test(e.request.url))) { const c = res.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); }
    return res;
  }).catch(() => caches.match('index.html'))));
});
