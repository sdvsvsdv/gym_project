// Loaded by the generated service worker (`importScripts` in vite.config.ts).
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? './', self.location.href).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const open = windows.find((client) => client.url.startsWith(self.registration.scope));
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      // Same page with another hash: the app moves to the screen without reloading.
      return open.navigate(url).catch(() => undefined);
    }),
  );
});
