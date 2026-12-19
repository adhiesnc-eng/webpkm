const CACHE_NAME = "pkm-sampanahan-v1.2.0";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./profil.html",
  "./layanan.html",
  "./alur.html",
  "./galeri.html",
  "./edukasi.html",
  "./skm.html",
  "./pengaduan.html",
  "./privasi.html",
  "./404.html",
  "./manifest.json",
  "./css/style.css",
  "./js/app.js",
  "./js/storage.js",
  "./data/jadwal.json",
  "./data/galeri.json",
  "./data/pemberitahuan.json",
  "./data/nakes.json",
  "./img/logo-puskesmas.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isDynamic =
    event.request.mode === "navigate" ||
    url.pathname.endsWith(".json") ||
    url.pathname.endsWith(".html");

  if (isDynamic) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return res;
        })
        .catch(() => caches.match(event.request).then((c) => c || caches.match("./404.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return res;
        })
    )
  );
});
