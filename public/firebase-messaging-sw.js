// ChatFlayer Dedicated Firebase Cloud Messaging Service Worker v3.0
// Handles Background Push Events & WebRTC Calling Payloads (Studio Calling Style)

importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

const firebaseConfig = {
  projectId: "my-first-chat-e6137",
  appId: "1:284622815190:web:0a86fef7dedee52d2a6e77",
  storageBucket: "my-first-chat-e6137.firebasestorage.app",
  apiKey: "AIzaSyDN5FVS2SCMH3C0m440KGKtAyttZCEKIA4",
  authDomain: "my-first-chat-e6137.firebaseapp.com",
  messagingSenderId: "284622815190"
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/**
 * Handle incoming Background Push Notification (FCM or Web Push)
 */
async function processPushPayload(payloadData) {
  if (!payloadData) return;

  const data = payloadData.data || payloadData;
  const isCall = data.type === 'CALL' || Boolean(data.callId);
  const callType = data.callType === 'video' ? 'Video' : 'Audio';
  const defaultIcon = '/chatflayer-icon.png';

  if (isCall) {
    // 1. High-Priority WebRTC Incoming Call (Persistent, Vibrating, Wake Client)
    const callerName = data.callerName || 'Someone';
    const callerAvatar = data.callerAvatar || defaultIcon;
    const callId = data.callId || `call_${Date.now()}`;

    const notificationOptions = {
      body: `${callerName} is calling you on ChatFlayer...`,
      icon: callerAvatar,
      badge: defaultIcon,
      tag: `call-${callId}`,
      requireInteraction: true, // Stays on screen until answered or rejected (Studio Calling Style)
      renotify: true,
      silent: false,
      timestamp: Date.now(),
      vibrate: [1000, 500, 1000, 500, 1000, 500, 1000],
      data: {
        ...data,
        callId,
        isCall: true
      },
      actions: [
        { action: 'answer', title: '✅ Accept' },
        { action: 'decline', title: '❌ Decline' }
      ]
    };

    // Wake and notify any open client windows to start playing persistent ringtone
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    clientList.forEach((client) => {
      client.postMessage({
        type: 'INCOMING_CALL_PAYLOAD',
        data: {
          ...data,
          callId
        }
      });
    });

    await self.registration.showNotification(
      `Incoming ${callType} Call`,
      notificationOptions
    );
  } else {
    // 2. High-Priority Text / Media Message (Auto-dismisses after a few seconds)
    const senderName = data.senderName || 'New Message';
    const textPreview = data.text || (data.mediaType ? `Sent a ${data.mediaType}` : 'You have a new encrypted message');
    const senderAvatar = data.senderAvatar || defaultIcon;
    const tag = data.chatId ? `chat-${data.chatId}` : `msg-${Date.now()}`;

    const notificationOptions = {
      body: textPreview,
      icon: senderAvatar,
      badge: defaultIcon,
      tag: tag,
      requireInteraction: false,
      renotify: true,
      silent: false,
      timestamp: Date.now(),
      vibrate: [300, 100, 300],
      data: {
        ...data,
        isCall: false
      },
      actions: [
        { action: 'open', title: '💬 Open' }
      ]
    };

    await self.registration.showNotification(senderName, notificationOptions);

    // Auto-dismiss text message notification banner after 6 seconds
    setTimeout(async () => {
      try {
        const notifications = await self.registration.getNotifications({ tag });
        notifications.forEach((n) => n.close());
      } catch {}
    }, 6000);
  }
}

// Firebase Cloud Messaging background handler
messaging.onBackgroundMessage((payload) => {
  return processPushPayload(payload);
});

// Standard Web Push event listener fallback (handles raw FCM data-only payloads)
self.addEventListener('push', (event) => {
  if (!event.data) return;
  try {
    const rawData = event.data.json();
    event.waitUntil(processPushPayload(rawData));
  } catch (err) {
    try {
      const text = event.data.text();
      event.waitUntil(processPushPayload({ text }));
    } catch {}
  }
});

// Handle User Tap / Action on the System Notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const clickData = event.notification.data || {};
  const action = event.action || 'open';
  const isCall = clickData.isCall || Boolean(clickData.callId) || event.notification.tag?.startsWith('call-');

  // If user declined the call directly from notification action button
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
    : '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // 1. If an existing ChatFlayer window is open, focus it and route via postMessage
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

      // 2. If no window is currently open, launch new window directly into the active call UI
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

// When user dismisses/swipes away an incoming call notification without clicking an action button
self.addEventListener('notificationclose', (event) => {
  const clickData = event.notification.data || {};
  if (clickData.isCall || event.notification.tag?.startsWith('call-')) {
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      clientList.forEach((client) => {
        client.postMessage({
          type: 'NOTIFICATION_ACTION',
          action: 'decline',
          data: clickData
        });
      });
    });
  }
});
