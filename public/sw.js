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

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/shifts";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => {
      // An open app window goes to the shift the reminder is about; focus alone would leave it on whatever tab it was on.
      const open = all.find((c) => c.url.startsWith(self.location.origin) && "navigate" in c);
      if (open) return open.navigate(url).then((c) => (c || open).focus(), () => self.clients.openWindow(url));
      return self.clients.openWindow(url);
    }),
  );
});
