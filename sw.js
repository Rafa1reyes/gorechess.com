// GoreChess service worker: shows the Web Push notes sent by the gc-push function (backend/034) and
// opens the game when one is tapped. No fetch handler: nothing is cached, the page always comes
// from the network.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  const title = typeof data.title === "string" && data.title ? data.title : "GoreChess";
  const options = {
    body: typeof data.body === "string" ? data.body : "Open the game for details.",
    icon: "/icon-512.png",
    badge: "/icon-512.png",
    tag: typeof data.tag === "string" && data.tag ? data.tag : undefined,
    data: { url: typeof data.url === "string" && data.url ? data.url : "/" },
    renotify: true,
  };
  if (!options.tag) { delete options.tag; options.renotify = false; } // renotify needs a tag
  // a push that shows nothing can cost the subscription, so one is always shown
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let target = new URL("/", self.location.origin).href;
  try {
    const u = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin);
    if (u.origin === self.location.origin) target = u.href; // never open another site from a push
  } catch (e) { /* keep "/" */ }
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const mine = wins.filter((c) => new URL(c.url).origin === self.location.origin);
    // the game itself (the site's root page), not the privacy or delete-account page
    const game = mine.find((c) => new URL(c.url).pathname === "/");
    if (game) {
      await game.focus();
      // the page is told, and opens the match itself: no reload, no game in progress lost
      game.postMessage({ gc: "open", url: target });
      return;
    }
    if (mine.length) {
      try { await mine[0].focus(); await mine[0].navigate(target); return; } catch (e) { /* not ours to steer: open a new one */ }
    }
    return self.clients.openWindow(target);
  })());
});
