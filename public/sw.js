// Service Worker for Web Push Notifications

self.addEventListener("push", function (event) {
  const data = event.data ? event.data.json() : {};

  const title = data.title || "Notification";
  const options = {
    body: data.message || "",
    icon: data.icon || "/logo 1.jpg",
    badge: data.badge || "/logo 1.jpg",
    data: data.data || {},
    tag: data.tag || null,
    requireInteraction: data.requireInteraction || false,
    vibrate: data.vibrate || [200, 100, 200],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Handle notification click
self.addEventListener("notificationclick", function (event) {
  event.notification.close();

  const data = event.notification.data;
  let targetUrl = "/";

  // Determine target URL from notification data
  if (data?.action_url) {
    targetUrl = data.action_url;
  } else if (data?.type === "chat_session_shared") {
    if (data.share_id) {
      targetUrl = `/chat/shares/${data.share_id}`;
    } else if (data.duplicated_session_id) {
      targetUrl = `/chat?c=${data.duplicated_session_id}`;
    }
  } else if (data?.type === "quota_warning") {
    targetUrl = "/plans";
  }

  event.waitUntil(
    clients
      .matchAll({
        type: "window",
        includeUncontrolled: true,
      })
      .then((clientList) => {
        // Check if there's already a window open
        for (let i = 0; i < clientList.length; i++) {
          const client = clientList[i];
          if (client.url.includes(targetUrl) && "focus" in client) {
            return client.focus();
          }
        }
        // If no window is open, open a new one
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
      })
  );
});

// Handle notification close
self.addEventListener("notificationclose", function (event) {
  console.log("Notification closed:", event.notification.tag);
});

// Service worker install
self.addEventListener("install", function (event) {
  console.log("Service Worker installing...");
  self.skipWaiting();
});

// Service worker activate
self.addEventListener("activate", function (event) {
  console.log("Service Worker activating...");
  event.waitUntil(self.clients.claim());
});

