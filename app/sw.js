// Primero la red (siempre lo último); sin conexión, la copia guardada.
const CACHE = "calendata-html-14";
const ARCHIVOS = ["./", "index.html", "estilos.css", "app.js", "datos.js", "paquetes.js", "avisos.js", "manifest.webmanifest",
  "fuentes/caviardreams.ttf", "iconos/app-180.png", "iconos/app-192.png", "iconos/app-512.png", ...["inicio-fondo", "inicio-logo", "logo", "menu_calendario", "menu_turno", "menu_anual", "menu_festivo", "menu_antiguedad", "menu_permisos", "menu_social", "menu_afiliate", "menu_ajustes", "menu_descargar", "menu_salir", "lista-matrimonio", "lista-nacimiento", "lista-lactancia", "lista-hospitalizacion", "lista-fallecimiento", "lista-urgencia", "lista-traslado", "lista-juicio", "lista-examen", "lista-gafas", "lista-conducir", "lista-guarderia", "lista-ss", "lista-estudiante", "lista-discapacidad", "lista-prestamo"].map(n => `iconos/${n}.png`),
  ...Array.from({ length: 12 }, (_, i) => `iconos/dia-${i + 1}.png`)];

self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("calendata-html-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  ev.respondWith(fetch(ev.request).then(r => {
    if (r.ok) {
      const copia = r.clone();
      ev.waitUntil(caches.open(CACHE).then(c => c.put(ev.request, copia)));
    }
    return r;
  }).catch(() => caches.match(ev.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
