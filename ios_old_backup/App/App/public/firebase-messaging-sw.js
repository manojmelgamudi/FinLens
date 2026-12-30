importScripts("https://www.gstatic.com/firebasejs/10.9.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.9.0/firebase-messaging-compat.js");

self.addEventListener('fetch', () => {
  // To avoid workbox conflicts, we simply add a fetch listener.
});

// "Default" Firebase configuration (this can be empty if only using messaging)
const firebaseConfig = {
  apiKey: "AIzaSyBv3axdlRX336OoiFagf4STk4v-2m69UeY",
  authDomain: "myfinlensapp.firebaseapp.com",
  projectId: "myfinlensapp",
  storageBucket: "myfinlensapp.firebasestorage.app",
  messagingSenderId: "698318196959",
  appId: "1:698318196959:web:9f8e7d7d34cf38a700996a"
};

try {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();
  
  messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Received background message ', payload);
    const notificationTitle = payload.notification?.title || 'FinLens Notification';
    const notificationOptions = {
      body: payload.notification?.body,
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-72x72.png',
      data: payload.data
    };
  
    self.registration.showNotification(notificationTitle, notificationOptions);
  });
} catch (e) {
  console.log("firebase messaging sw init failed (expected if config missing)", e);
}

self.addEventListener('notificationclick', function(event) {
  event.notification.close();

  const urlToOpen = new URL(event.notification.data?.route || '/', self.location.origin).href;

  const promiseChain = clients.matchAll({
    type: 'window',
    includeUncontrolled: true
  }).then((windowClients) => {
    let matchingClient = null;

    for (let i = 0; i < windowClients.length; i++) {
      const windowClient = windowClients[i];
      if (windowClient.url === urlToOpen) {
        matchingClient = windowClient;
        break;
      }
    }

    if (matchingClient) {
      return matchingClient.focus();
    } else {
      return clients.openWindow(urlToOpen);
    }
  });

  event.waitUntil(promiseChain);
});
