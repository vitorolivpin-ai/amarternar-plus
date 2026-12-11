// Service worker do AMARternar+: exibe as notificações do alarme de ordenha
// e abre o app na aba de ordenha quando a usuária toca na notificação.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || '/?aba=ordenha';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.postMessage({ type: 'OPEN_ORDENHA' });
            return client.focus();
          }
        }

        return self.clients.openWindow(targetUrl);
      })
  );
});
