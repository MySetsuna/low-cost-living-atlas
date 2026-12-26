// Low-Cost Living Atlas service worker.
// Versioned caches: bumping ASSET_V in index.html + CACHE_V here drops old
// shells/assets on activate, so users never get stuck on a stale version.
// Strategy:
//  - navigations: network-first, cache fallback (fresh HTML, offline shell)
//  - same-origin versioned assets (?v=...): cache-first (immutable per version)
//  - Wikimedia images: cache-first, capped (viewed photos load instantly)
//  - everything else: network only
const CACHE_V = '20261226i';
const SHELL = 'atlas-shell-' + CACHE_V;
const ASSETS = 'atlas-assets-' + CACHE_V;
const IMAGES = 'atlas-images-v1'; // survives version bumps; capped below
const IMAGE_CAP = 160;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(['./', './index.html', './manifest.webmanifest',
      './icons/icon-192.png', './icons/icon-512.png',
      './icons/icon-maskable-512.png', './icons/apple-touch-icon.png']
    ).catch(() => {});
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keep = [SHELL, ASSETS, IMAGES];
    const names = await caches.keys();
    await Promise.all(names.filter(n => !keep.includes(n)).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function trim(cacheName, cap) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - cap; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(SHELL);
        cache.put('./index.html', fresh.clone());
        return fresh;
      } catch (err) {
        const cache = await caches.open(SHELL);
        return (await cache.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  const isImage = /(^|\.)wikimedia\.org$/.test(url.hostname);
  if (isImage) {
    e.respondWith((async () => {
      const cache = await caches.open(IMAGES);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) { cache.put(req, res.clone()); trim(IMAGES, IMAGE_CAP); }
      return res;
    })());
    return;
  }

  if (url.origin === self.location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(ASSETS);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    })());
  }
});
