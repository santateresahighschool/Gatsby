// Gatsby service worker: shows shift reminders sent by web push and opens the shift on a tap, and a small offline page when a page load has no network.
const CACHE = "gatsby-offline-v1";
const ICON = "/icon-192.png";
const OFFLINE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Offline - Gatsby</title>
<style>html,body{height:100%;margin:0}body{display:grid;place-items:center;background:oklch(0.995 0.002 85);color:oklch(0.22 0.01 285);font:16px/1.5 system-ui,-apple-system,sans-serif;text-align:center;padding:24px}
img{width:64px;height:64px;border-radius:16px}h1{font-size:24px;line-height:32px;margin:20px 0 4px;letter-spacing:-0.015em}p{margin:0;color:oklch(0.5 0.01 285)}
button{margin-top:24px;min-width:160px;height:48px;border:0;border-radius:12px;background:oklch(0.5 0.13 290);color:#fff;font:inherit;font-weight:500}button:active{opacity:.7}</style></head>
<body><main><img src="${ICON}" alt=""><h1>You're offline</h1><p>Connect to the internet and try again.</p><button onclick="location.reload()">Try again</button></main>
<script>addEventListener("online",()=>location.reload())</script></body></html>`;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(ICON)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", (e) =>
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())),
);

// A page load that cannot reach the server (a tab tap with no signal falls back to one) gets the offline page instead of the browser's error.
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).catch(() => new Response(OFFLINE, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } })));
  } else if (r.method === "GET" && new URL(r.url).pathname === ICON) {
    e.respondWith(caches.match(r).then((hit) => hit || fetch(r)));
  }
});

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { body: e.data ? e.data.text() : "" };
  }
  e.waitUntil(
    self.registration.showNotification(d.title || "Gatsby", {
      body: d.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: d.tag,
      data: { url: d.url || "/shifts" },
    }),
  );
});

// Tapping a reminder opens its page: an open Gatsby window is sent there, and with none (or one that cannot navigate) a new window opens.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/shifts";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (all) => {
      const mine = all.filter((c) => c.url.startsWith(self.location.origin + "/") && "navigate" in c);
      const open = mine.find((c) => c.focused) || mine[0];
      if (open) {
        try {
          const there = await open.navigate(url);
          return await (there || open).focus();
        } catch {
          // A window that cannot navigate (uncontrolled or cross-origin) falls through to a new window.
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
