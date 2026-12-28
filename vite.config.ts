import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command }) => {
  const isBuild = command === 'build';
  return {
    plugins: [
      {
        name: 'dslink-shared-firebase-config',
        enforce: 'pre',
        transform(code, id) {
          if (!id.split('?')[0].endsWith('/src/lib/index-COMOowaA.jsx')) return null;
          // The legacy app contains its own Firebase SDK and an inlined config.
          // Keep its single app/auth instance, but use the same config as the server.
          const legacyConfig = 'HM={projectId:_te,appId:Ete,apiKey:Ate,authDomain:kte,storageBucket:Dte,messagingSenderId:Tte,measurementId:Ite,oAuthClientId:Rte,recaptchaSiteKey:Pte}';
          if (code.split(legacyConfig).length !== 2) {
            throw new Error('Legacy Firebase config changed; update the shared-config transform.');
          }
          const config = JSON.parse(
            readFileSync(new URL('./firebase-applet-config.json', import.meta.url), 'utf8')
          );
          return { code: code.replace(legacyConfig, `HM=${JSON.stringify(config)}`), map: null };
        },
      },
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
            'favicon.ico',
            'favicon-16x16.png',
            'favicon-32x32.png',
            'favicon-192x192.png',
            'favicon-512x512.png',
            'apple-touch-icon.png',
            'manifest.json',
            'retailer-manifest.json',
            'offline.html',
            'assets/brand/dslink-mark.webp',
            'assets/brand/devspark-logo.webp',
            'assets/pwa/retailer-icon-192.png',
            'assets/pwa/retailer-icon-512.png',
          ],
          workbox: {
            maximumFileSizeToCacheInBytes: 512 * 1024,
            // Precache only essential app shell CSS/JS and PWA metadata; media & admin chunks load dynamically
            globPatterns: [
              '**/*.css',
              'assets/*.js',
              'offline.html',
              'manifest.json',
              'retailer-manifest.json',
            ],
            globIgnores: [
              '**/assets/aistudio/**',
              '**/dslink.html',
              '**/devsparksoft.html',
              '**/assets/Admin*.js',
              '**/assets/ManualPayAdminPortal*.js',
              '**/assets/WifiBill*.js',
              '**/assets/DSLinkPayPage*.js',
              '**/assets/RetailerPortalPage*.js',
              '**/assets/RetailerLoginPage*.js',
              '**/assets/firebase-*.js',
              '**/assets/supabase-*.js',
              '**/assets/stripe-*.js',
              '**/assets/QRCodePrint*.js',
              '**/assets/CustomerDashboard*.js',
              '**/assets/legalPolicies*.js',
              '**/assets/knowledgeBaseConfig*.js',
              '**/assets/DSLinkAIChatWidget*.js',
              '**/assets/TopUpStarlinkPage*.js',
              '**/assets/SubscriberInvoiceViewPage*.js',
            ],
            cleanupOutdatedCaches: true,
            clientsClaim: true,
            skipWaiting: true,
            navigateFallback: '/offline.html',
            navigateFallbackDenylist: [
              /^\/api\//i,
              /^\/pay(\/|$)/i,
              /^\/admin(\/|$)/i,
              /^\/hugli(\/|$)/i,
              /^\/cart(\/|$)/i,
              /^\/checkout(\/|$)/i,
              /^\/account(\/|$)/i,
              /^\/track(\/|$)/i,
              /^\/retailer\/(portal|login|set-password)(\/|$)/i,
              /^\/robots\.txt$/i,
              /^\/sitemap\.xml$/i,
              /^\/manifest\.json$/i,
              /^\/retailer-manifest\.json$/i,
              /^\/sw\.js$/i,
              /^\/workbox-/i,
            ],
            runtimeCaching: [
              {
                // STRICT PRIVACY & FRESHNESS: Never cache APIs, DSLink Pay, checkout, cart,
                // retailer login/portal, or SEO/manifest endpoints in Service Worker caches.
                urlPattern: ({ url }) =>
                  /^\/api\//i.test(url.pathname) ||
                  /^\/pay(\/|$)/i.test(url.pathname) ||
                  /^\/admin(\/|$)/i.test(url.pathname) ||
                  /^\/hugli(\/|$)/i.test(url.pathname) ||
                  /^\/cart(\/|$)/i.test(url.pathname) ||
                  /^\/checkout(\/|$)/i.test(url.pathname) ||
                  /^\/account(\/|$)/i.test(url.pathname) ||
                  /^\/track(\/|$)/i.test(url.pathname) ||
                  /^\/retailer\/(portal|login|set-password)(\/|$)/i.test(url.pathname) ||
                  /^\/(robots\.txt|sitemap\.xml|manifest\.json|retailer-manifest\.json)$/i.test(
                    url.pathname
                  ),
                handler: 'NetworkOnly',
              },
              {
                // All public SPA navigations (/, /retailer, /kits/*, /rental, /BD/*, /bn/*, etc.):
                // Network-first so installed PWAs always receive fresh deploys, and NEVER cache redirect responses.
                urlPattern: ({ request, url }) =>
                  request.mode === 'navigate' &&
                  !/^\/(api|pay|admin|hugli|cart|checkout|account|track)(\/|$)/i.test(url.pathname) &&
                  !/^\/retailer\/(portal|login|set-password)(\/|$)/i.test(url.pathname),
                handler: 'NetworkFirst',
                options: {
                  cacheName: 'dslink-public-pages-v3',
                  networkTimeoutSeconds: 4,
                  expiration: {
                    maxEntries: 30,
                    maxAgeSeconds: 60 * 60 * 24, // 24 hours max fallback
                  },
                  cacheableResponse: {
                    statuses: [200],
                  },
                  plugins: [
                    {
                      cacheWillUpdate: async ({ response }: { response: Response }) => {
                        if (
                          !response ||
                          response.status !== 200 ||
                          response.type !== 'basic' ||
                          response.redirected
                        ) {
                          return null;
                        }
                        return response;
                      },
                    },
                  ],
                },
              },
              {
                // Public static media & brand assets only (never private KYC or API URLs)
                urlPattern: ({ request, url }) =>
                  (request.destination === 'image' ||
                    url.pathname.startsWith('/assets/brand/') ||
                    url.pathname.startsWith('/assets/logos/') ||
                    url.pathname.startsWith('/assets/pwa/') ||
                    url.pathname.startsWith('/assets/retailer/') ||
                    url.pathname.startsWith('/assets/catalog/')) &&
                  !url.pathname.startsWith('/api/'),
                handler: 'StaleWhileRevalidate',
                options: {
                  cacheName: 'dslink-public-media-v3',
                  expiration: {
                    maxEntries: 60,
                    maxAgeSeconds: 60 * 60 * 24 * 14, // 14 days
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
      minify: 'esbuild',
      cssMinify: true,
      target: 'es2020',
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/scheduler/')) {
              return 'react-vendor';
            }
            if (id.includes('/lucide-react/')) {
              return 'icons-vendor';
            }
            if (id.includes('/@supabase/')) {
              return 'supabase-vendor';
            }
            if (id.includes('/@stripe/')) {
              return 'stripe-vendor';
            }
            if (id.includes('/firebase/') || id.includes('/@firebase/')) {
              return 'firebase-vendor';
            }
            return undefined;
          },
        },
      },
    },
  };
});
