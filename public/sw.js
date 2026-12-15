/**
 * ATC service worker.
 *
 * Strategy by request type:
 *  - navigations: network first, falling back to the cached page, then /offline
 *  - static assets (images, fonts, CSS, JS): stale-while-revalidate
 *  - admin: always the network; on failure a navigation gets /offline, but
 *    no admin response is ever written to a cache
 *  - everything else (API): straight to the network, never cached
 */
const VERSION = "atc-v4";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PAGES).then((cache) => cache.addAll([OFFLINE_URL])).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

function isAsset(request) {
  return ["image", "font", "style", "script"].includes(request.destination);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Admin pages and API responses are per-user and live, so they are never
  // cached. Admin navigations still fall back to the offline page, otherwise
  // the installed app shows a browser error screen when the network drops.
  if (url.pathname.startsWith("/admin")) {
    if (request.mode === "navigate") {
      event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
    }
    return;
  }
  if (url.pathname.startsWith("/api")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(PAGES).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => (await caches.match(request)) ?? caches.match(OFFLINE_URL)),
    );
    return;
  }

  if (isAsset(request)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            const copy = response.clone();
            caches.open(ASSETS).then((cache) => cache.put(request, copy));
            return response;
          })
          .catch(() => cached);
        return cached ?? network;
      }),
    );
  }
});

// "New quiz is live" alerts sent by lib/push/server.ts.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "ATC Daily Quiz";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "A new quiz is up. Five questions, a few minutes.",
      icon: "/icons/icon-192.png",
      tag: data.tag || "atc",
      renotify: true,
      data: { url: data.url || "/daily-quiz" },
    }),
  );
});

// Tapping the alert focuses an open ATC window, or opens one, on the quiz.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/daily-quiz", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (open) return open.navigate(target).then((client) => (client || open).focus());
      return self.clients.openWindow(target);
    }),
  );
});
