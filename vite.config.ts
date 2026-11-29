import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command }) => {
  const isBuild = command === 'build';
  return {
    plugins: [
      react({
        exclude: [/index-COMOowaA\.jsx$/],
      }),
      tailwindcss(),
      isBuild &&
        VitePWA({
          registerType: 'autoUpdate',
          injectRegister: false,
          manifest: false,
          includeAssets: [
            'favicon.svg',
            'favicon.ico',
            'favicon-devspark.jpg',
            'favicon-192x192.png',
            'favicon-512x512.png',
            'apple-touch-icon.png',
            'devspark-header-logo.svg',
            'manifest.json',
            'retailer-manifest.json',
            'offline.html',
            'assets/brand/dslink-mark.png',
            'assets/brand/dslink-mark.webp',
            'assets/pwa/retailer-icon-192.png',
            'assets/pwa/retailer-icon-512.png',
            'assets/pwa/retailer-icon-maskable-512.png',
            'assets/pwa/retailer-apple-touch-icon.png',
          ],
          workbox: {
            maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
            globPatterns: ['**/*.{js,css,html,ico,png,jpg,webp,svg,woff,woff2}'],
            globIgnores: ['**/assets/aistudio/**'],
            cleanupOutdatedCaches: true,
            clientsClaim: true,
            skipWaiting: true,
            navigateFallback: '/offline.html',
            navigateFallbackDenylist: [
              /^\/api\//i,
              /^\/pay(\/|$)/i,
              /^\/admin(\/|$)/i,
              /^\/cart(\/|$)/i,
              /^\/checkout(\/|$)/i,
              /^\/account(\/|$)/i,
              /^\/track(\/|$)/i,
              /^\/retailer\/(portal|login|set-password)(\/|$)/i,
              /^\/robots\.txt$/i,
              /^\/sitemap\.xml$/i,
              /^\/manifest\.json$/i,
              /^\/retailer-manifest\.json$/i,
              /^\/(bn|my|zh-hans)(\/|$)/i,
            ],
            runtimeCaching: [
              {
                // STRICT PRIVACY & FRESHNESS: Never cache APIs (orders, KYC, pricing, checkout, payment links, courier/Steadfast)
                // or authenticated/transactional app routes in service worker caches.
                urlPattern: ({ url }) =>
                  /^\/api\//i.test(url.pathname) ||
                  /^\/pay(\/|$)/i.test(url.pathname) ||
                  /^\/admin(\/|$)/i.test(url.pathname) ||
                  /^\/cart(\/|$)/i.test(url.pathname) ||
                  /^\/checkout(\/|$)/i.test(url.pathname) ||
                  /^\/account(\/|$)/i.test(url.pathname) ||
                  /^\/track(\/|$)/i.test(url.pathname) ||
                  /^\/retailer\/(portal|login|set-password)(\/|$)/i.test(url.pathname),
                handler: 'NetworkOnly',
              },
              {
                // Public informational storefront & public retailer landing pages: network-first with 3s timeout
                urlPattern: ({ request, url }) =>
                  request.mode === 'navigate' &&
                  (/^\/($|bn|my|zh-hans|rental|promos|legal|rental-policy|kits|packages|retailer$)/i.test(
                    url.pathname
                  ) ||
                    /^\/BD(\/(en|bn))?\/?$/i.test(url.pathname)),
                handler: 'NetworkFirst',
                options: {
                  cacheName: 'dslink-public-pages-v2',
                  networkTimeoutSeconds: 3,
                  expiration: {
                    maxEntries: 25,
                    maxAgeSeconds: 60 * 60 * 24 * 3, // 3 days
                  },
                  cacheableResponse: {
                    statuses: [200],
                  },
                },
              },
              {
                // Public static media & brand assets only (never private KYC or API URLs)
                urlPattern: ({ request, url }) =>
                  (request.destination === 'image' ||
                    url.pathname.startsWith('/assets/brand/') ||
                    url.pathname.startsWith('/assets/pwa/') ||
                    url.pathname.startsWith('/assets/retailer/') ||
                    url.pathname.startsWith('/assets/catalog/')) &&
                  !url.pathname.startsWith('/api/'),
                handler: 'StaleWhileRevalidate',
                options: {
                  cacheName: 'dslink-public-media-v2',
                  expiration: {
                    maxEntries: 60,
                    maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                  },
                  cacheableResponse: {
                    statuses: [200],
                  },
                },
              },
              {
                urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'google-fonts-cache',
                  expiration: {
                    maxEntries: 10,
                    maxAgeSeconds: 60 * 60 * 24 * 365,
                  },
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
              {
                urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'gstatic-fonts-cache',
                  expiration: {
                    maxEntries: 20,
                    maxAgeSeconds: 60 * 60 * 24 * 365,
                  },
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
            ],
          },
          devOptions: {
            enabled: false,
            type: 'module',
          },
        }),
      !isBuild && {
        name: 'dslink-dev-pwa-virtual-stub',
        resolveId(id: string) {
          if (id === 'virtual:pwa-register') return '\0virtual:pwa-register';
          return null;
        },
        load(id: string) {
          if (id === '\0virtual:pwa-register') {
            return 'export function registerSW() { return () => Promise.resolve(); }';
          }
          return null;
        },
      },
    ].filter(Boolean),
    server: {
      port: 3000,
      host: true,
      allowedHosts: true,
      hmr: false,
    },
    build: {
      minify: false,
    },
  };
});
