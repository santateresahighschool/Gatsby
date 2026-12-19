// Gatsby service worker: shows shift reminders sent by web push and opens the shift on a tap.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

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
