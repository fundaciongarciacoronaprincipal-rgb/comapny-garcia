/* GGC Music · Service Worker: interfaz disponible sin conexión.
   La música se guarda individualmente en IndexedDB desde la aplicación. */
const CACHE_NAME = "ggc-music-shell-v3";
const SHELL = ["./", "./manifest.webmanifest"];
const SUPABASE_SDK = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL);
    try {
      const response = await fetch(SUPABASE_SDK, { mode: "cors", cache: "reload" });
      if (response.ok) await cache.put(SUPABASE_SDK, response);
    } catch (error) {
      // La app puede abrir offline aunque la sincronización Supabase no esté disponible.
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("ggc-music-shell-") && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET") return;

  // Navegación: intenta actualizar en línea y usa la página guardada si no hay red.
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        const cache = await caches.open(CACHE_NAME);
        cache.put("./", fresh.clone());
        return fresh;
      } catch (error) {
        return (await caches.match(request)) || (await caches.match("./")) || Response.error();
      }
    })());
    return;
  }

  // SDK Supabase: conserva una copia para que la app pueda iniciar offline.
  if (url.href === SUPABASE_SDK) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) {
        fetch(request).then(response => { if (response.ok) cache.put(request, response.clone()); }).catch(() => {});
        return cached;
      }
      try { return await fetch(request); } catch (error) { return Response.error(); }
    })());
    return;
  }

  // Recursos del mismo origen: cache-first, con actualización en segundo plano.
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) {
        fetch(request).then(response => { if (response.ok) cache.put(request, response.clone()); }).catch(() => {});
        return cached;
      }
      try {
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      } catch (error) { return Response.error(); }
    })());
  }
});
