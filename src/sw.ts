/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";
import { clientsClaim } from "workbox-core";

declare let self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

// Force immediate update upon new deployment
self.skipWaiting();
clientsClaim();

// =========================================================================
// Background 09:00 AM Upcoming Payments Checker for Standalone PWAs
// =========================================================================

function calculateCalendarDaysDiff(todayStr: string, futureStr: string): number {
  const [tY, tM, tD] = todayStr.split("-").map(Number);
  const [fY, fM, fD] = futureStr.split("-").map(Number);
  const todayUtc = Date.UTC(tY, tM - 1, tD);
  const futureUtc = Date.UTC(fY, fM - 1, fD);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((futureUtc - todayUtc) / msPerDay);
}

/**
 * Reads FinLensDB directly in the Service Worker and sends lock screen notifications
 * for upcoming payments due today, tomorrow, in 2 days, or in 3 days.
 */
async function checkAndDeliverDuePaymentNotificationsInSW(triggerReason: string): Promise<void> {
  try {
    const dbData = await new Promise<{
      recurringOccurrences: any[];
      recurringItems: any[];
      transactions: any[];
      history: any[];
    }>((resolve) => {
      const request = indexedDB.open("FinLensDB");
      request.onerror = () =>
        resolve({ recurringOccurrences: [], recurringItems: [], transactions: [], history: [] });
      request.onsuccess = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        const availableStores = ["recurringOccurrences", "recurringItems", "transactions", "notificationHistory"].filter(
          (s) => db.objectStoreNames.contains(s)
        );

        if (availableStores.length === 0) {
          db.close();
          resolve({ recurringOccurrences: [], recurringItems: [], transactions: [], history: [] });
          return;
        }

        const tx = db.transaction(availableStores, "readonly");
        const result: any = {
          recurringOccurrences: [],
          recurringItems: [],
          transactions: [],
          history: [],
        };

        if (db.objectStoreNames.contains("recurringOccurrences")) {
          tx.objectStore("recurringOccurrences").getAll().onsuccess = (ev: any) => {
            result.recurringOccurrences = ev.target.result || [];
          };
        }
        if (db.objectStoreNames.contains("recurringItems")) {
          tx.objectStore("recurringItems").getAll().onsuccess = (ev: any) => {
            result.recurringItems = ev.target.result || [];
          };
        }
        if (db.objectStoreNames.contains("transactions")) {
          tx.objectStore("transactions").getAll().onsuccess = (ev: any) => {
            result.transactions = ev.target.result || [];
          };
        }
        if (db.objectStoreNames.contains("notificationHistory")) {
          tx.objectStore("notificationHistory").getAll().onsuccess = (ev: any) => {
            result.history = ev.target.result || [];
          };
        }

        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onerror = () => {
          db.close();
          resolve(result);
        };
      };
    });

    const now = new Date();
    const todayYMD = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;

    const deliveredSet = new Set<string>();
    for (const h of dbData.history) {
      if (h.id) deliveredSet.add(h.id);
      if (h.paymentId && h.reminderType && h.dueDate) {
        deliveredSet.add(`${h.paymentId}:${h.reminderType}:${h.dueDate}`);
      }
    }

    const newDeliveredRecords: any[] = [];
    const recurringMap = new Map<string, any>();
    for (const r of dbData.recurringItems) {
      if (!r.isDeleted) recurringMap.set(r.id, r);
    }

    // 1. Check Recurring Occurrences
    const seenOccurrences = new Set<string>();
    for (const occ of dbData.recurringOccurrences) {
      if (occ.status === "paid" || occ.status === "skipped" || occ.isDeleted) continue;
      if (seenOccurrences.has(occ.identity || occ.id)) continue;
      seenOccurrences.add(occ.identity || occ.id);

      const parentItem = recurringMap.get(occ.recurringId);
      if (!parentItem) continue;

      const dateStr = occ.occurrenceDate ? occ.occurrenceDate.split("T")[0] : null;
      if (!dateStr) continue;

      const daysDiff = calculateCalendarDaysDiff(todayYMD, dateStr);

      let reminderType = "";
      let dueTiming = "";
      if (daysDiff === 3) {
        reminderType = "three-days";
        dueTiming = "Due in 3 days";
      } else if (daysDiff === 2) {
        reminderType = "two-days";
        dueTiming = "Due in 2 days";
      } else if (daysDiff === 1) {
        reminderType = "tomorrow";
        dueTiming = "Due tomorrow";
      } else if (daysDiff === 0) {
        reminderType = "today";
        dueTiming = "Due today";
      }

      if (reminderType) {
        const paymentId = `occ_${occ.id}`;
        const dedupeKey = `${paymentId}:${reminderType}:${dateStr}`;

        if (!deliveredSet.has(dedupeKey)) {
          deliveredSet.add(dedupeKey);

          const formattedAmount = Number(occ.amount).toLocaleString();
          const title = "Upcoming Payment";
          const body = `${parentItem.name} - ₹${formattedAmount} is ${dueTiming}.`;

          await self.registration.showNotification(title, {
            body,
            icon: "/pwa-192x192.png",
            badge: "/pwa-192x192.png",
            vibrate: [100, 50, 100],
            data: {
              paymentId,
              url: `/?paymentId=${paymentId}`,
            },
            tag: `payment-${paymentId}-${reminderType}`,
            renotify: true,
          } as NotificationOptions);

          newDeliveredRecords.push({
            id: dedupeKey,
            paymentId,
            reminderType,
            dueDate: dateStr,
            deliveredAt: Date.now(),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
      }
    }

    // 2. Check Pending Transactions with due date
    for (const tx of dbData.transactions) {
      if (tx.isDeleted) continue;
      if (!tx.isPending || !tx.dueDate) continue;

      const dateStr = tx.dueDate.split("T")[0];
      const daysDiff = calculateCalendarDaysDiff(todayYMD, dateStr);

      let reminderType = "";
      let dueTiming = "";
      if (daysDiff === 3) {
        reminderType = "three-days";
        dueTiming = "Due in 3 days";
      } else if (daysDiff === 2) {
        reminderType = "two-days";
        dueTiming = "Due in 2 days";
      } else if (daysDiff === 1) {
        reminderType = "tomorrow";
        dueTiming = "Due tomorrow";
      } else if (daysDiff === 0) {
        reminderType = "today";
        dueTiming = "Due today";
      }

      if (reminderType) {
        const paymentId = `tx_${tx.id}`;
        const dedupeKey = `${paymentId}:${reminderType}:${dateStr}`;

        if (!deliveredSet.has(dedupeKey)) {
          deliveredSet.add(dedupeKey);

          const name = tx.note || tx.category || "Pending Payment";
          const formattedAmount = Number(tx.amount).toLocaleString();
          const title = "Upcoming Payment";
          const body = `${name} - ₹${formattedAmount} is ${dueTiming}.`;

          await self.registration.showNotification(title, {
            body,
            icon: "/pwa-192x192.png",
            badge: "/pwa-192x192.png",
            vibrate: [100, 50, 100],
            data: {
              paymentId,
              url: `/?paymentId=${paymentId}`,
            },
            tag: `payment-${paymentId}-${reminderType}`,
            renotify: true,
          } as NotificationOptions);

          newDeliveredRecords.push({
            id: dedupeKey,
            paymentId,
            reminderType,
            dueDate: dateStr,
            deliveredAt: Date.now(),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
      }
    }

    // 3. Save newly delivered records back to IndexedDB so they never duplicate
    if (newDeliveredRecords.length > 0) {
      await new Promise<void>((resolve) => {
        const req = indexedDB.open("FinLensDB");
        req.onsuccess = (ev) => {
          const db = (ev.target as IDBOpenDBRequest).result;
          if (!db.objectStoreNames.contains("notificationHistory")) {
            db.close();
            resolve();
            return;
          }
          const writeTx = db.transaction("notificationHistory", "readwrite");
          const store = writeTx.objectStore("notificationHistory");
          for (const rec of newDeliveredRecords) {
            store.put(rec);
          }
          writeTx.oncomplete = () => {
            db.close();
            resolve();
          };
          writeTx.onerror = () => {
            db.close();
            resolve();
          };
        };
        req.onerror = () => resolve();
      });
    }

    console.log(
      `[ServiceWorker] 09:00 AM upcoming payments check completed (${triggerReason}). Delivered: ${newDeliveredRecords.length}`
    );
  } catch (err) {
    console.error("[ServiceWorker] Error in checkAndDeliverDuePaymentNotificationsInSW:", err);
  }
}

// Periodic Background Sync event (fires periodically even when PWA is not open on Android)
self.addEventListener("periodicsync", (event: any) => {
  if (event.tag === "upcoming-payments-9am" || event.tag === "check-payments") {
    event.waitUntil(checkAndDeliverDuePaymentNotificationsInSW("periodicsync"));
  }
});

// Background Sync event (fires when device connects/wakes)
self.addEventListener("sync", (event: any) => {
  if (event.tag === "upcoming-payments-sync" || event.tag === "daily-9am-check") {
    event.waitUntil(checkAndDeliverDuePaymentNotificationsInSW("sync"));
  }
});

// Client postMessage event
self.addEventListener("message", (event: ExtendableMessageEvent) => {
  if (event.data) {
    if (event.data.type === "CHECK_UPCOMING_PAYMENTS") {
      event.waitUntil(checkAndDeliverDuePaymentNotificationsInSW("postMessage"));
    } else if (event.data.type === "SKIP_WAITING") {
      self.skipWaiting();
    }
  }
});

// Web Push event listener (APNs / FCM push triggers)
self.addEventListener("push", (event: PushEvent) => {
  let data: any = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: "Upcoming Payment", body: `${event.data.text()}` };
    }
  }

  // If this push is an automatic 9:00 AM trigger ping
  if (data && data.type === "CHECK_UPCOMING_PAYMENTS") {
    event.waitUntil(checkAndDeliverDuePaymentNotificationsInSW("push-ping"));
    return;
  }

  const title = data.title || "Upcoming Payment";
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
        return matchingClient.focus();
      } else {
        return self.clients.openWindow(urlToOpen);
      }
    });

  event.waitUntil(promiseChain);
});

// Intercept Web Share Target POST requests
self.addEventListener("fetch", (event: FetchEvent) => {
  const url = new URL(event.request.url);

  if (event.request.method === "POST" && url.pathname === "/share/transaction") {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const file = formData.get("image") as File | null;
          const text = formData.get("text") as string | null;
          const title = formData.get("title") as string | null;
          const shareUrl = formData.get("url") as string | null;

          const dbName = "FinLensSharedDB";
          const storeName = "SharedContent";

          await new Promise<void>((resolve, reject) => {
            const request = indexedDB.open(dbName, 1);
            request.onupgradeneeded = (e) => {
              const db = (e.target as IDBOpenDBRequest).result;
              if (!db.objectStoreNames.contains(storeName)) {
                db.createObjectStore(storeName, { keyPath: "id" });
              }
            };
            request.onsuccess = (e) => {
              const db = (e.target as IDBOpenDBRequest).result;
              const tx = db.transaction(storeName, "readwrite");
              const store = tx.objectStore(storeName);
              store.put({
                id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
                timestamp: Date.now(),
                file: file || undefined,
                text: text || undefined,
                title: title || undefined,
                url: shareUrl || undefined,
              });
              tx.oncomplete = () => resolve();
              tx.onerror = () => reject(tx.error);
            };
            request.onerror = () => reject(request.error);
          });

          // Redirect the window to the import screen
          return Response.redirect("/share", 303);
        } catch (error) {
          console.error("Error processing share target", error);
          return Response.redirect("/share?share_error=true", 303);
        }
      })()
    );
  }
});
