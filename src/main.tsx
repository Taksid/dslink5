import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

// Guard against external DOM mutations (e.g. head tag scripts or browser extensions)
// detaching nodes that React 19 later attempts to remove or insertBefore during commit.
if (typeof window !== 'undefined' && typeof Node !== 'undefined') {
  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(child: T): T {
    if (child && child.parentNode !== this) {
      return child;
    }
    return originalRemoveChild.call(this, child) as T;
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(newNode: T, referenceNode: Node | null): T {
    if (referenceNode && referenceNode.parentNode !== this) {
      return this.appendChild(newNode);
    }
    return originalInsertBefore.call(this, newNode, referenceNode) as T;
  };
}

// Clear legacy/outdated SW Cache Storage buckets ONLY (never touches localStorage, sessionStorage, or cookies
// so user cart and retailer/customer login sessions remain completely intact).
async function cleanupLegacyAppCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const legacyBucketPattern =
      /^dslink-public-(pages|media)-v[123]$|^dslink-redirect|^dslink-domain/i;
    const keys = await window.caches.keys();
    await Promise.all(
      keys.filter((key) => legacyBucketPattern.test(key)).map((key) => window.caches.delete(key))
    );
  } catch {
    // non-fatal
  }
}

// Mount React immediately so restricted/sandboxed iframes (where navigator.serviceWorker throws SecurityError)
// can never prevent the application from rendering.
const rootContainer = document.getElementById('root');
if (rootContainer) {
  ReactDOM.createRoot(rootContainer).render(<App />);
}

// Register DSLink PWA Service Worker in production only; unregister stale dev SWs in preview so routes stay fresh.
if (typeof window !== 'undefined') {
  try {
    const swContainer =
      typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? navigator.serviceWorker
        : null;
    if (swContainer) {
      if (import.meta.env.PROD) {
        cleanupLegacyAppCaches();

        const hadActiveController = Boolean(swContainer.controller);
        const SW_RELOAD_GUARD_KEY = 'dslink_sw_reloaded_at';

        swContainer.addEventListener('controllerchange', () => {
          if (!hadActiveController) return;
          // Do not interrupt active checkout, DSLink Pay, or login forms
          const path = window.location.pathname.toLowerCase();
          if (
            /^\/(cart|checkout|pay|promos|rental|retailer\/login|retailer\/set-password)(\/|$)/i.test(
              path
            )
          ) {
            return;
          }
          try {
            const lastReload = Number(window.sessionStorage.getItem(SW_RELOAD_GUARD_KEY) || '0');
            if (Date.now() - lastReload < 15000) return;
            window.sessionStorage.setItem(SW_RELOAD_GUARD_KEY, String(Date.now()));
          } catch {
            // continue
          }
          window.location.reload();
        });

        registerSW({
          immediate: true,
          onRegisteredSW(_swUrl, registration) {
            if (!registration) return;
            const triggerUpdate = () => {
              registration.update().catch(() => {});
            };
            triggerUpdate();
            document.addEventListener('visibilitychange', () => {
              if (document.visibilityState === 'visible') {
                triggerUpdate();
              }
            });
            setInterval(triggerUpdate, 15 * 60 * 1000);
          },
          onRegisterError(error) {
            console.warn('DSLink Service Worker registration skipped:', error);
          },
        });
      } else {
        swContainer
          .getRegistrations()
          .then((regs) => regs.forEach((r) => r.unregister().catch(() => {})))
          .catch(() => {});
      }
    }
  } catch {
    // Sandboxed / restricted iframe contexts throw SecurityError when accessing navigator.serviceWorker
  }
}
