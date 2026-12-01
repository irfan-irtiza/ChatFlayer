import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { registerSwInstance } from './utils/notifications';

// Prevent two-finger pinch-to-zoom across the application UI, strictly allowing it for photos, videos, and story creation
if (typeof window !== 'undefined') {
  const isAllowedZoomTarget = (el: EventTarget | null): boolean => {
    if (!(el instanceof Element)) return false;
    return Boolean(
      el.closest(
        '[data-allow-zoom="true"], .allow-zoom, .media-zoomable, .story-canvas, #story-preview-container, .story-media-container, .media-viewer-content'
      )
    );
  };

  // Block multi-touch gestures on non-media UI
  window.addEventListener(
    'touchstart',
    (e: TouchEvent) => {
      if (e.touches.length > 1 && !isAllowedZoomTarget(e.target)) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  window.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (e.touches.length > 1 && !isAllowedZoomTarget(e.target)) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // Safari iOS gesturestart / gesturechange
  window.addEventListener('gesturestart', (e: Event) => {
    if (!isAllowedZoomTarget(e.target)) {
      e.preventDefault();
    }
  });

  window.addEventListener('gesturechange', (e: Event) => {
    if (!isAllowedZoomTarget(e.target)) {
      e.preventDefault();
    }
  });
}

// Register PWA service worker immediately with automatic live update detection
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const initServiceWorker = () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        registerSwInstance(reg);
        console.log('ChatFlayer SW active:', reg.scope);

        // Immediate check on startup
        reg.update().catch(() => {});

        let lastUpdateCheck = Date.now();
        const checkUpdateThrottled = () => {
          const now = Date.now();
          if (now - lastUpdateCheck > 10 * 60 * 1000) {
            lastUpdateCheck = now;
            reg.update().catch(() => {});
          }
        };

        // Check for updates when phone/app is brought to foreground (throttled)
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkUpdateThrottled();
          }
        });

        window.addEventListener('focus', checkUpdateThrottled);

        // Check if an updated worker is already waiting in background
        if (reg.waiting && navigator.serviceWorker.controller) {
          if (!sessionStorage.getItem('chatflayer_update_dismissed')) {
            window.dispatchEvent(new CustomEvent('chatflayer:update-available'));
          }
        }

        // Listen for new service worker being installed while an existing version is running
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                if (!sessionStorage.getItem('chatflayer_update_dismissed')) {
                  window.dispatchEvent(new CustomEvent('chatflayer:update-available'));
                }
              }
            });
          }
        });
      })
      .catch((err) => console.warn('ChatFlayer SW registration failed:', err));
  };

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    initServiceWorker();
  } else {
    window.addEventListener('DOMContentLoaded', initServiceWorker, { once: true });
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
