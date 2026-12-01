// ChatFlayer Service Worker v2.20.2 - Build 2026.11.10-13
const SW_VERSION = 'chatflayer-v2.20.2-build-20261110-13';

self.addEventListener('install', (event) => {
  // Allow immediate activation on initial install; for updates, wait for SKIP_WAITING
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data && event.data.type === 'CLEAR_CALL_NOTIFICATION') {
    self.registration.getNotifications({ tag: 'incoming-call' }).then((notifications) => {
      notifications.forEach((n) => n.close());
    });
  }
});

// Handle Background Push Notifications
self.addEventListener('push', (event) => {
  if (!event.data) return;

  try {
    const data = event.data.json();
    const title = data.title || 'ChatFlayer';
    const isCall = data.tag === 'incoming-call' || data.type === 'call';

    const options = {
      body: data.body || 'You have a new encrypted message.',
      icon: data.icon || '/chatflayer-icon.png',
      badge: '/chatflayer-icon.png',
      vibrate: isCall ? [500, 250, 500, 250, 500, 250, 500] : [300, 100, 300, 100, 300],
      tag: data.tag || (isCall ? 'incoming-call' : 'chatflayer-alert'),
      data: data.data || {},
      requireInteraction: isCall ? true : (data.requireInteraction || false),
      renotify: true,
      silent: false,
      timestamp: Date.now(),
      actions: isCall
        ? [
            { action: 'answer', title: '✅ Receive' },
            { action: 'decline', title: '❌ Reject' }
          ]
        : [
            { action: 'open', title: '💬 Open' }
          ]
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch (err) {
    console.warn('Push error:', err);
  }
});

// Focus or Open App when Notification is Tapped or Action is Clicked
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const clickData = event.notification.data || {};
  const action = event.action || 'open';
  const isCall = event.notification.tag === 'incoming-call' || Boolean(clickData.callId);

  // If user declined the call directly from notification bar action button
  if (action === 'decline') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        clientList.forEach((client) => {
          client.postMessage({
            type: 'NOTIFICATION_ACTION',
            action: 'decline',
            data: clickData
          });
        });
      })
    );
    return;
  }

  const targetUrl = isCall
    ? `/?callId=${encodeURIComponent(clickData.callId || '')}${action === 'answer' ? '&autoAnswer=true' : ''}`
    : clickData.chatId
    ? `/?chatWith=${encodeURIComponent(clickData.chatId)}`
    : clickData.storyId
    ? `/?story=${encodeURIComponent(clickData.storyId)}`
    : '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // If a window is already open, focus it and notify it via postMessage without forcing a slow page reload!
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({
            type: 'NOTIFICATION_ACTION',
            action: action === 'answer' ? 'answer' : 'open',
            data: clickData
          });
          return client.focus();
        }
      }

      // No window open: open new window to target URL
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

// When an incoming call notification is dismissed by user swiping away, do not decline active call
self.addEventListener('notificationclose', (_event) => {
  // Dismissing the heads-up notification should simply silence the visual prompt without terminating the call
});
