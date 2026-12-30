// Guarda solo los archivos de la app (no datos). Red primero para recibir actualizaciones.
const CACHE = 'ehr-shell-v0.52.0';
const SHELL = ['./', './index.html', './app.js', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(api|rest|auth|storage|functions)\//.test(u.pathname)) return;   // los datos nunca se guardan en el dispositivo
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))));
});
// Notificación del sistema. El servidor solo manda un texto general; si llega algo ilegible se muestra uno neutro.
const TEXTO = 'Tienes una novedad en Enterprise HR.';
const interna = (url) => (/^(\.\/)?#\/[\w/-]*$/.test(url || '') ? url.replace(/^\.\//, '') : '#/inicio');   // nunca abre páginas ajenas a la app
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { /* mensaje sin formato */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification('Enterprise HR', { body: String(d.texto || TEXTO).slice(0, 160), icon: 'icon-192.png', badge: 'icon-192.png', tag: d.id ? 'ehr-' + d.id : 'ehr', requireInteraction: d.prioridad === 'critica', data: { url: interna(d.url) } }),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => cs.forEach((c) => c.postMessage({ tipo: 'aviso' })))
  ]));
});
// Al tocar el aviso: enfoca la app abierta y la lleva a la sección, o la abre ahí
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const h = interna(e.notification.data && String(e.notification.data.url || '').replace(/^[^#]*/, ''));
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => 'focus' in x);
    if (c) { c.postMessage({ tipo: 'ir', url: h }); return c.focus(); }
    return self.clients.openWindow('./' + h);
  }));
});
