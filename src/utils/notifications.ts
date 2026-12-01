/**
 * Universal System Push Notification Utility
 * Handles Android Notification Drawer & Desktop Notification Bar
 */

let cachedSwRegistration: ServiceWorkerRegistration | null = null;

export function registerSwInstance(reg: ServiceWorkerRegistration) {
  cachedSwRegistration = reg;
}

export interface SystemNotificationOptions {
  body?: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: any;
  vibrate?: number[];
  requireInteraction?: boolean;
  actions?: { action: string; title: string; icon?: string }[];
  renotify?: boolean;
  silent?: boolean;
}

/**
 * Robustly acquire an active ServiceWorkerRegistration
 */
export async function getServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (cachedSwRegistration) return cachedSwRegistration;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;

  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) {
      cachedSwRegistration = existing;
      return existing;
    }
  } catch {}

  try {
    const ready = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500))
    ]);
    if (ready) {
      cachedSwRegistration = ready;
      return ready;
    }
  } catch {}

  try {
    const registered = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
    cachedSwRegistration = registered;
    return registered;
  } catch {}

  return null;
}

/**
 * Request notification permission from the user
 */
export async function requestSystemNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      getServiceWorkerRegistration().catch(() => {});
    }
    return permission;
  } catch {
    return 'default';
  }
}

/**
 * Show system notification on phone notification bar / desktop status bar.
 * Uses ServiceWorkerRegistration.showNotification() which is mandatory on mobile Android.
 */
export async function showSystemNotification(
  title: string,
  options: SystemNotificationOptions = {}
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;

  // If permission is still default, attempt to request it
  let perm = Notification.permission;
  if (perm === 'default') {
    try {
      perm = await Notification.requestPermission();
    } catch {}
  }
  if (perm !== 'granted') return;

  const defaultIcon = '/chatflayer-icon.png';
  const notificationOptions: any = {
    body: options.body || '',
    icon: options.icon || defaultIcon,
    badge: options.badge || defaultIcon,
    tag: options.tag || 'chatflayer-notification',
    data: options.data || {},
    vibrate: options.vibrate || [300, 100, 300, 100, 300],
    requireInteraction: options.requireInteraction ?? false,
    renotify: options.renotify ?? true,
    silent: options.silent ?? false,
    timestamp: Date.now()
  };

  if (options.actions && options.actions.length > 0) {
    notificationOptions.actions = options.actions;
  }

  // 1. Mandatory for Android / Mobile PWA: Service Worker showNotification
  if ('serviceWorker' in navigator) {
    try {
      const registration = await getServiceWorkerRegistration();
      if (registration && registration.showNotification) {
        await registration.showNotification(title, notificationOptions);
        return;
      }
    } catch (swErr) {
      console.warn('Service worker showNotification error:', swErr);
    }
  }

  // 2. Desktop-only fallback (never invoke Notification constructor on Android / mobile where it is illegal)
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  if (!isMobile) {
    try {
      const notif = new Notification(title, notificationOptions);
      notif.onclick = () => {
        window.focus();
        if (options.data) {
          window.dispatchEvent(
            new CustomEvent('chatflayer:notification-click', { detail: options.data })
          );
        }
        notif.close();
      };
    } catch (err) {
      console.warn('Desktop Notification fallback failed:', err);
    }
  }
}
