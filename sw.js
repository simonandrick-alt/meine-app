const CACHE = 'meine-app-v24';
const FILES = ['./', 'index.html', 'app.js', 'lock.js', 'rechner.js', 'pdf.js', 'baustelle.js', 'abnahme.js', 'assistent.js', 'ideen.js', 'radar.js', 'zeichnung.js', 'heute.js', 'werkzeuge.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'kueche.json', 'fonts/jakarta-400.woff2', 'fonts/jakarta-500.woff2', 'fonts/jakarta-600.woff2', 'fonts/jakarta-700.woff2', 'fonts/jakarta-800.woff2', 'fonts/caveat-brush.woff2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Nur eigene Dateien behandeln; erst online holen, offline aus dem Speicher
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Immer beim Server nachfragen (no-cache), damit Updates sofort ankommen; offline aus dem Speicher
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => {
    if (r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});
