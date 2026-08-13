/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";
import { clientsClaim } from "workbox-core";

declare let self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

// Force immediate update upon new deployment
self.skipWaiting();
clientsClaim();

// Web Push event listener
self.addEventListener("push", (event: PushEvent) => {
  let data: any = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: "FinLens Payment Reminder", body: event.data.text() };
    }
  }

  const title = data.title || "FinLens Payment Reminder";
  const options: NotificationOptions & Record<string, any> = {
    body: data.body || "You have an upcoming payment due.",
    icon: "/pwa-192x192.png",
    badge: "/pwa-192x192.png",
    vibrate: [100, 50, 100],
    data: {
      paymentId: data.paymentId,
      transactionType: data.transactionType,
      url: data.url || (data.paymentId ? `/?paymentId=${data.paymentId}` : "/"),
    },
    tag: data.paymentId ? `payment-${data.paymentId}` : undefined,
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Notification click event listener
self.addEventListener("notificationclick", (event: NotificationEvent) => {
  event.notification.close();
  const paymentId = event.notification.data?.paymentId;
  const targetUrl = event.notification.data?.url || (paymentId ? `/?paymentId=${paymentId}` : "/");
  const urlToOpen = new URL(targetUrl, self.location.origin).href;

  const promiseChain = self.clients
    .matchAll({
      type: "window",
      includeUncontrolled: true,
    })
    .then((windowClients) => {
      let matchingClient: WindowClient | null = null;
      for (let i = 0; i < windowClients.length; i++) {
        const windowClient = windowClients[i];
        if (new URL(windowClient.url).origin === self.location.origin) {
          matchingClient = windowClient as WindowClient;
          break;
        }
      }

      if (matchingClient) {
        matchingClient.postMessage({
          type: "NOTIFICATION_CLICK",
          paymentId,
          url: targetUrl,
        });
        return matchingClient.focus().then((client) => {
          if (client && client.navigate) {
            return client.navigate(urlToOpen);
          }
        });
      } else {
        return self.clients.openWindow(urlToOpen);
      }
    });

  event.waitUntil(promiseChain);
});
