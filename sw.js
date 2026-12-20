/* Lernzimmer на GitHub Pages выключен (20.12.2026): этот service worker удаляет старый кэш,
   снимает себя и перезагружает открытые вкладки (там уже переадресация на новый адрес).
   Сборка 20261220-104903 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => {
  const clean = (async () => {
    try { await self.clients.claim(); } catch (_) {}
    for (const k of await caches.keys()) await caches.delete(k);
    await self.registration.unregister();
  })();
  e.waitUntil(clean);
  // перезагрузка — уже после активации, иначе навигация ждёт этот же worker
  clean.then(() => self.clients.matchAll({ type: "window" }))
    .then(cs => cs.forEach(c => c.navigate(c.url).catch(() => {})));
});
