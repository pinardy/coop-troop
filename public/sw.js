// Offline support: whatever is asked for comes out of the cache at once, and is fetched again behind that for the
// next time. The whole app is one page, so a new version is there from the second time it is opened.
// A new number here has installed copies fetch it all afresh.
const CACHE = "coop-troop-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  // Only this game's older ones. Other games may be served from the same place, and would lose theirs.
  const old = (key) => key.startsWith("coop-troop-") && key !== CACHE;
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter(old).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const cache = caches.open(CACHE);
  const fresh = fetch(e.request);
  const kept = fresh.then((res) => {
    if (!res.ok) return;
    const copy = res.clone();
    return cache.then((c) => c.put(e.request, copy));
  });
  // Offline, perhaps, or full.
  e.waitUntil(kept.catch(() => {}));
  e.respondWith(cache.then((c) => c.match(e.request)).then((had) => had ?? fresh));
});
