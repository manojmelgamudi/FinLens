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

// Intercept Web Share Target POST requests
self.addEventListener('fetch', (event: FetchEvent) => {
  const url = new URL(event.request.url);
  
  if (event.request.method === 'POST' && url.pathname === '/share/transaction') {
    event.respondWith((async () => {
      try {
        const formData = await event.request.formData();
        const file = formData.get('image') as File | null;
        const text = formData.get('text') as string | null;
        const title = formData.get('title') as string | null;
        const shareUrl = formData.get('url') as string | null;

        // Save to IndexedDB bridge
        // We write the raw IDB transaction here since SharedContentBridge might not be bundled properly into the SW scope by VitePWA unless imported carefully.
        // It's safer to use raw IndexedDB in the SW script.
        const dbName = 'FinLensSharedDB';
        const storeName = 'SharedContent';
        
        await new Promise<void>((resolve, reject) => {
          const request = indexedDB.open(dbName, 1);
          request.onupgradeneeded = (e) => {
            const db = (e.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains(storeName)) {
              db.createObjectStore(storeName, { keyPath: 'id' });
            }
          };
          request.onsuccess = (e) => {
            const db = (e.target as IDBOpenDBRequest).result;
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            store.put({
              id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
              timestamp: Date.now(),
              file: file || undefined,
              text: text || undefined,
              title: title || undefined,
              url: shareUrl || undefined
            });
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          };
          request.onerror = () => reject(request.error);
        });

        // Redirect the window to the import screen
        return Response.redirect('/import?shared=true', 303);
      } catch (error) {
        console.error("Error processing share target", error);
        return Response.redirect('/import?share_error=true', 303);
      }
    })());
  }
});
