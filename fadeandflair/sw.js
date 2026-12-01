/* NAIROlab PWA service worker, adjusted for Fade & Flair.
   Keep it next to index.html. It makes the app installable and lets it open offline.
   Changes from the original: (1) install no longer fails if one listed file is missing,
   (2) cdn.jsdelivr.net is dropped because this app loads no libraries from it,
   (3) an offline visit to any page of the app falls back to the saved index.html.
   Change VERSION to clear the saved copy of the app on every phone. */
const VERSION = "1";

// Each app's caches are named after its own address, so apps on one website never touch each other's.
const PREFIX = "nairolab:" + new URL(self.registration.scope).pathname + ":";
const CACHE = PREFIX + VERSION;

const APP_FILES = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];

// Libraries and fonts from other websites: saved after the first load, so the app opens offline.
const LIBRARY_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(APP_FILES.map((file) => cache.add(file).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function keep(request, response) {
  if (response.ok || response.type === "opaque") {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;                 // the AI's requests go straight to the server
  const url = new URL(request.url);

  // The app's own files: always ask the website first, so a new upload shows up straight away.
  // Use the saved copy only when the phone is offline.
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request, { cache: "no-cache" })
        .then((response) => keep(request, response))
        .catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || (request.mode === "navigate" ? caches.match("./index.html") : undefined)))
    );
    return;
  }

  // Fonts: the saved copy first, the internet if there is none.
  if (LIBRARY_HOSTS.includes(url.hostname)) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((response) => keep(request, response))));
    return;
  }

  // Everything else (the trycloudflare.com AI tunnel, pictures from other websites) is left alone.
});
