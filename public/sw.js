// Service worker de l'application (PWA).
//
// Objectif : pouvoir ouvrir l'application sans réseau (coquille HTML/JS/CSS), et rien d'autre.
// AUCUNE donnée financière n'est mise en cache : seules les requêtes GET vers la même origine
// sont concernées, et les appels Supabase (autre origine) passent toujours directement au réseau.
//
// Stratégies :
// - navigation (index.html) : réseau d'abord, copie de secours utilisée hors ligne ;
// - /assets/* (fichiers Vite dont le nom contient un hash, donc immuables) : cache d'abord.

const CACHE_NAME = "budget-shell-v1";
const SHELL_URL = "/";
const MAX_ASSET_ENTRIES = 60;

self.addEventListener("install", () => {
  // Activation immédiate de la nouvelle version
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Supprimer les caches des versions précédentes du service worker
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)));
      await self.clients.claim();
    })()
  );
});

// Limite la taille du cache : les anciens fichiers /assets/ s'accumulent à chaque déploiement
const trimCache = async (cache) => {
  const keys = await cache.keys();
  const assetKeys = keys.filter((request) => new URL(request.url).pathname.startsWith("/assets/"));
  const excess = assetKeys.length - MAX_ASSET_ENTRIES;
  for (let i = 0; i < excess; i++) {
    await cache.delete(assetKeys[i]);
  }
};

const networkFirstShell = async (request) => {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(SHELL_URL, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(SHELL_URL);
    if (cached) return cached;
    throw error;
  }
};

const cacheFirstAsset = async (request) => {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    await trimCache(cache);
  }
  return response;
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Autre origine (Supabase, etc.) : jamais intercepté, jamais mis en cache
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstShell(request));
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirstAsset(request));
  }
  // Tout le reste (icônes, manifest, sw.js…) : comportement réseau normal
});
