// Service worker minimal : rend l'application installable et affiche une page hors ligne.
// Pas de cache des données métier : un marchand doit toujours voir l'état réel de son parc.
const OFFLINE = "/hors-ligne.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open("ps-v1").then((c) => c.add(OFFLINE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
});
