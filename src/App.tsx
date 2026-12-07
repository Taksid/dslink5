import React, { useState, useEffect } from 'react';
import { PromosCheckoutPage } from './pages/PromosCheckout';
import { RedPolicyAlertPage } from './pages/RedPolicyAlert';
import { PriceSyndicateAlertPage } from './pages/PriceSyndicateAlert';
import { RentalPlanPage } from './pages/RentalPlan';
import { RentalPolicyPage } from './pages/RentalPolicy';
import { LegalCenterPage } from './pages/LegalCenter';
import { LegalPolicyDetailPage } from './pages/LegalPolicyDetail';
import { WarrantyPortalPage } from './pages/WarrantyPortal';
import { RoamingGuaranteePage } from './pages/RoamingGuaranteePage';
import { WorldwideDeliveryPage } from './pages/WorldwideDeliveryPage';
import { CartCheckoutPage } from './pages/CartCheckoutPage';
import { AdminGlobalHubPage } from './pages/AdminGlobalHub';
import { RetailerPublicPage } from './pages/RetailerPublicPage';
import { RetailerPortalPage } from './pages/RetailerPortalPage';
import { KitsCatalogPage } from './pages/KitsCatalogPage';
import { KitDetailPage } from './pages/KitDetailPage';
import { DSLinkPayPage } from './pages/DSLinkPayPage';
import { StorefrontHomePage } from './pages/StorefrontHomePage';
import BillingPolicyPage from './pages/BillingPolicyPage';
import SubscriberInvoiceViewPage from './pages/SubscriberInvoiceViewPage';
import TopUpStarlinkPage from './pages/TopUpStarlinkPage';
import { OrderCanceledPage } from './pages/OrderCanceledPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { KnowledgeBaseFaqPage } from './pages/KnowledgeBaseFaqPage';
import { CompanyProfilePage } from './pages/CompanyProfilePage';
import { DSLinkAIChatWidget } from './components/DSLinkAIChatWidget';
import {
  buildCountryRetailerPath,
  getRetailerLanguageMeta,
  parsePublicRetailerRoute,
} from './data/isoCountries';
import { OrderConfirmedPopup } from './components/OrderConfirmedPopup';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { Preloader3D } from './components/Preloader3D';
import { SiteHeader } from './components/SiteHeader';
import { Footer } from './components/Footer';
import { useIpGeolocationLanguage } from './hooks/useIpGeolocationLanguage';
import {
  GSC_VERIFICATION_CODE,
  OFFICIAL_FAVICON_LOGO_URL,
  OFFICIAL_HEADER_LOGO_URL,
  SupportedDomain,
  resolveDomainFromRequest,
} from './lib/domainConfig';
import { getLocalizedRouteSeo } from './lib/multilingualSeo';
import { buildLocalePath, isKnownSiteRoute, parseLocalePath } from './lib/localeRouting';
import { LANGUAGE_LABELS } from './lib/i18n';
import './lib/pricingConfig';
import './lib/shippingConfig';
import './lib/currencyConfig';
import './lib/cartStore';

/**
 * BrandingFixer: Enforces official DEVSPARK LINK / DSLINK / DEV SPARK SOFT LIMITED
 * favicon, brand asset integrity, and smooth mobile/PWA vertical touch scrolling.
 */
function BrandingFixer() {
  useEffect(() => {
    let isMutating = false;

    const fixBranding = () => {
      if (isMutating) return;
      isMutating = true;
      try {
        // 0. Preserve PNG/ICO favicons defined in index.html; only repair legacy broken favicon paths
        const iconLinks = document.querySelectorAll('link[rel*="icon"]');
        iconLinks.forEach((link) => {
          const href = link.getAttribute('href') || '';
          if (href.includes('wvr3yrds') || href.includes('favicon-devspark')) {
            link.setAttribute('href', OFFICIAL_FAVICON_LOGO_URL);
            link.setAttribute('type', 'image/png');
          }
        });

        // 1. Replace any legacy WhatsApp/old favicon URLs in images dynamically without overwriting wordmark logos
        const images = document.querySelectorAll('img');
        images.forEach((img) => {
          const currentSrc = img.getAttribute('src') || '';
          const lowerSrc = currentSrc.toLowerCase();

          if (lowerSrc.includes('wvr3yrds')) {
            img.src = OFFICIAL_HEADER_LOGO_URL;
            img.alt = 'DEVSPARK LINK — DSLINK | DEV SPARK SOFT LIMITED';
            img.removeAttribute('srcset');
          }
        });

        // 2. Ensure Mobile & Standalone PWA vertical touch scrolling is never locked (without masking overflow)
        if (document.documentElement) {
          document.documentElement.style.overflowY = 'auto';
          document.documentElement.style.height = 'auto';
          document.documentElement.style.touchAction = 'pan-y pinch-zoom';
        }
        if (document.body) {
          document.body.style.overflowY = 'visible';
          document.body.style.height = 'auto';
          document.body.style.position = 'relative';
          document.body.style.touchAction = 'pan-y pinch-zoom';
        }
      } finally {
        isMutating = false;
      }
    };

    fixBranding();

    const observer = new MutationObserver(fixBranding);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'alt'],
    });

    return () => observer.disconnect();
  }, []);

  return null;
}

export default function App() {
  const { language } = useIpGeolocationLanguage();
  const [currentPath, setCurrentPath] = useState(
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [, setCurrentSearch] = useState(
    typeof window !== 'undefined' ? window.location.search : ''
  );

  const retailerPublicRoute = parsePublicRetailerRoute(currentPath);
  const parsedRoute = parseLocalePath(currentPath);

  // Normalize non-canonical prefixes like /en or /zh-cn or legacy /resell /reseller slugs on client navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = window.location.search || '';
    const hash = window.location.hash || '';
    if (retailerPublicRoute?.kind === 'redirect_to_canonical' && retailerPublicRoute.redirectTarget) {
      const target = `${retailerPublicRoute.redirectTarget}${qs}${hash}`;
      window.history.replaceState({}, '', target);
      setCurrentPath(retailerPublicRoute.redirectTarget);
      setCurrentSearch(qs);
      return;
    }
    if (parsedRoute.canonicalRedirectPath) {
      const target = `${parsedRoute.canonicalRedirectPath}${qs}${hash}`;
      window.history.replaceState({}, '', target);
      setCurrentPath(parsedRoute.canonicalRedirectPath);
      setCurrentSearch(qs);
    }
  }, [parsedRoute.canonicalRedirectPath, retailerPublicRoute?.kind, retailerPublicRoute?.redirectTarget]);

  const navigateTo = (path: string) => {
    const rawPathPart = path.split('#')[0].split('?')[0] || '/';
    const isDirectRetailerOrPortalPath =
      rawPathPart === '/retailer' ||
      rawPathPart.startsWith('/retailer/') ||
      Boolean(parsePublicRetailerRoute(rawPathPart));
    const localized = isDirectRetailerOrPortalPath
      ? path
      : buildLocalePath(path, parsedRoute.locale);
    let targetUrl = localized;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const countrySim = params.get('country');
      if (countrySim && !localized.includes('?')) {
        const [beforeHash, hashPart] = localized.split('#');
        targetUrl = `${beforeHash}?country=${encodeURIComponent(countrySim)}${hashPart ? `#${hashPart}` : ''}`;
      }
    }
    const cleanPathname = targetUrl.split('#')[0].split('?')[0] || '/';
    const queryPartIndex = targetUrl.indexOf('?');
    const hashPartIndex = targetUrl.indexOf('#');
    const cleanSearch =
      queryPartIndex >= 0
        ? targetUrl.slice(queryPartIndex, hashPartIndex >= 0 && hashPartIndex > queryPartIndex ? hashPartIndex : undefined)
        : '';

    window.history.pushState({}, '', targetUrl);
    setCurrentPath(cleanPathname);
    setCurrentSearch(cleanSearch);
    if (hashPartIndex >= 0) {
      const hashId = targetUrl.slice(hashPartIndex + 1);
      setTimeout(() => {
        const el = document.getElementById(hashId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo(0, 0);
    }
  };

  const activeDomain: SupportedDomain =
    typeof window !== 'undefined'
      ? resolveDomainFromRequest(
          window.location.hostname,
          window.location.pathname,
          new URLSearchParams(window.location.search).get('domain')
        )
      : 'devsparksoft.com.bd';

  useEffect(() => {
    let lastPath = window.location.pathname;
    let lastSearch = window.location.search;

    const handleLocationChange = () => {
      const path = window.location.pathname;
      const search = window.location.search;
      if (path !== lastPath || search !== lastSearch) {
        const pathChanged = path !== lastPath;
        lastPath = path;
        lastSearch = search;
        setCurrentPath(path);
        setCurrentSearch(search);
        if (pathChanged) {
          window.scrollTo(0, 0);
        }
      }
    };

    window.addEventListener('popstate', handleLocationChange);

    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;

    history.pushState = function (...args) {
      originalPushState.apply(this, args);
      setTimeout(handleLocationChange, 0);
    };

    history.replaceState = function (...args) {
      originalReplaceState.apply(this, args);
      setTimeout(handleLocationChange, 0);
    };

    const interval = setInterval(handleLocationChange, 300);

    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      history.pushState = originalPushState;
      history.replaceState = originalReplaceState;
      clearInterval(interval);
    };
  }, []);

  const normalizedPath = parsedRoute.basePath.toLowerCase().replace(/\/+$/, '') || '/';

  // Sync stable, IP-independent multilingual SEO head tags per locale URL
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const upsertMeta = (attr: 'name' | 'property' | 'http-equiv', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const setCanonicalAndHreflangs = (
      canonicalHref: string,
      hreflangEntries: { hreflang: string; href: string }[]
    ) => {
      let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!canonicalEl) {
        canonicalEl = document.createElement('link');
        canonicalEl.rel = 'canonical';
        document.head.appendChild(canonicalEl);
      }
      canonicalEl.href = canonicalHref;

      document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((node) => node.remove());
      hreflangEntries.forEach((entry) => {
        const linkEl = document.createElement('link');
        linkEl.setAttribute('rel', 'alternate');
        linkEl.setAttribute('hreflang', entry.hreflang);
        linkEl.setAttribute('href', entry.href);
        linkEl.setAttribute('data-seo-hreflang', 'true');
        document.head.appendChild(linkEl);
      });
    };

    const activeRetailerRoute = parsePublicRetailerRoute(currentPath);
    if (activeRetailerRoute && (activeRetailerRoute.kind === 'worldwide' || activeRetailerRoute.kind === 'country')) {
      const pageLang = activeRetailerRoute.lang || activeRetailerRoute.country?.defaultLang || 'en';
      const langMeta = getRetailerLanguageMeta(pageLang);
      const retailerOrigin = 'https://devsparksoft.com.bd';
      const retailerCanonicalPath = activeRetailerRoute.country
        ? buildCountryRetailerPath(activeRetailerRoute.country.slug, pageLang)
        : '/retailer';
      const retailerCanonicalUrl = `${retailerOrigin}${retailerCanonicalPath}`;
      const retailerTitle = activeRetailerRoute.country
        ? `DSLink Starlink Retailer Program — ${activeRetailerRoute.country.name} | DEVSPARK LINK`
        : 'DSLink Worldwide Starlink Retailer & Dropshipping Program | DEVSPARK LINK';
      const retailerDescription =
        'Sell genuine Starlink kits as an authorized DSLink retailer with zero inventory. Apply online, manage customer orders, and track deliveries and commissions.';
      const retailerHreflangs = activeRetailerRoute.country
        ? [
            ...activeRetailerRoute.country.supportedLangs.map((code) => ({
              hreflang: getRetailerLanguageMeta(code).hreflang,
              href: `${retailerOrigin}${buildCountryRetailerPath(
                activeRetailerRoute.country!.slug,
                code
              )}`,
            })),
            {
              hreflang: 'x-default',
              href: `${retailerOrigin}${buildCountryRetailerPath(
                activeRetailerRoute.country.slug,
                activeRetailerRoute.country.defaultLang
              )}`,
            },
          ]
        : [{ hreflang: 'x-default', href: `${retailerOrigin}/retailer` }];

      document.documentElement.lang = langMeta.hreflang;
      document.documentElement.dir = langMeta.dir;
      upsertMeta('name', 'description', retailerDescription);
      upsertMeta(
        'name',
        'robots',
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
      );
      upsertMeta(
        'name',
        'googlebot',
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
      );
      upsertMeta('http-equiv', 'content-language', langMeta.hreflang);
      upsertMeta('property', 'og:type', 'website');
      upsertMeta('property', 'og:title', retailerTitle);
      upsertMeta('property', 'og:description', retailerDescription);
      upsertMeta('property', 'og:url', retailerCanonicalUrl);
      upsertMeta('name', 'twitter:title', retailerTitle);
      upsertMeta('name', 'twitter:description', retailerDescription);
      upsertMeta('name', 'twitter:url', retailerCanonicalUrl);
      setCanonicalAndHreflangs(retailerCanonicalUrl, retailerHreflangs);
      return;
    }

    const seo = getLocalizedRouteSeo(activeDomain, currentPath);

    document.documentElement.lang = seo.htmlLang;
    document.documentElement.dir = LANGUAGE_LABELS[language]?.dir || 'ltr';
    document.title = seo.title;

    const robotsValue = seo.noindex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    upsertMeta('name', 'description', seo.description);
    upsertMeta('name', 'keywords', seo.keywords);
    upsertMeta('name', 'robots', robotsValue);
    upsertMeta('name', 'googlebot', robotsValue);
    upsertMeta('http-equiv', 'content-language', seo.htmlLang);
    upsertMeta('name', 'google-site-verification', GSC_VERIFICATION_CODE);

    upsertMeta('property', 'og:type', seo.isArticle ? 'article' : 'website');
    upsertMeta('property', 'og:title', seo.title);
    upsertMeta('property', 'og:description', seo.description);
    upsertMeta('property', 'og:url', seo.canonicalUrl);
    upsertMeta('property', 'og:locale', seo.ogLocale);

    // Replace og:locale:alternate tags cleanly for published locales
    document.querySelectorAll('meta[property="og:locale:alternate"]').forEach((node) => node.remove());
    seo.ogLocaleAlternates.forEach((altLocale) => {
      const altEl = document.createElement('meta');
      altEl.setAttribute('property', 'og:locale:alternate');
      altEl.setAttribute('content', altLocale);
      document.head.appendChild(altEl);
    });

    upsertMeta('name', 'twitter:title', seo.title);
    upsertMeta('name', 'twitter:description', seo.description);
    upsertMeta('name', 'twitter:url', seo.canonicalUrl);

    setCanonicalAndHreflangs(seo.canonicalUrl, seo.hreflangLinks);
  }, [activeDomain, currentPath, language]);

  const isLegalCenterRoute = normalizedPath === '/legal';
  const legalSubSlug = normalizedPath.startsWith('/legal/')
    ? normalizedPath.slice('/legal/'.length)
    : null;

  const checkIsRedPolicyRoute = () => {
    return (
      normalizedPath === '/red-policy-alert' ||
      normalizedPath === '/policy-alert' ||
      normalizedPath === '/terms/red-policy-alert'
    );
  };

  const checkIsPriceSyndicateRoute = () => {
    return (
      normalizedPath === '/price-syndicate-alert' ||
      normalizedPath === '/syndicate-alert' ||
      normalizedPath === '/rental-kit-alert'
    );
  };

  const checkIsPromoRoute = () => {
    if (typeof window === 'undefined') return false;
    const search = window.location.search.toLowerCase();
    const hash = window.location.hash.toLowerCase();

    return (
      normalizedPath === '/promos' ||
      normalizedPath.startsWith('/promos/') ||
      search.includes('promo') ||
      hash.includes('promo')
    );
  };

  const checkIsRentalPolicyRoute = () => {
    return (
      normalizedPath === '/rental-policy' ||
      normalizedPath === '/terms/rental' ||
      normalizedPath === '/terms/rental-policy'
    );
  };

  const checkIsRentalRoute = () => {
    return (
      normalizedPath === '/rental' ||
      normalizedPath === '/rental-plan' ||
      normalizedPath === '/rent'
    );
  };

  const isRentalPolicyRoute = checkIsRentalPolicyRoute();
  const isRentalRoute = checkIsRentalRoute();
  const isRedPolicyRoute = checkIsRedPolicyRoute();
  const isPriceSyndicateRoute = checkIsPriceSyndicateRoute();
  const isPromoRoute = checkIsPromoRoute();
  const isWarrantyRoute =
    normalizedPath === '/warranty' ||
    normalizedPath === '/warranty-claim' ||
    normalizedPath === '/warranty-policy';
  const isRoamingRoute =
    normalizedPath === '/roaming-packages' || normalizedPath === '/roaming';
  const isRefundRoute =
    normalizedPath === '/money-back' ||
    normalizedPath === '/refund-claim' ||
    normalizedPath === '/refund-policy' ||
    normalizedPath === '/guarantee';
  const isWorldwideDeliveryRoute =
    normalizedPath === '/worldwide-delivery' || normalizedPath === '/delivery';
  const isBangladeshRoute = normalizedPath === '/starlink-bangladesh';
  const isMyanmarRoute = normalizedPath === '/starlink-myanmar';
  const isCartRoute = normalizedPath === '/cart' || normalizedPath === '/checkout';
  const rawPayPath = parsedRoute.basePath.replace(/\/+$/, '');
  const payToken = rawPayPath.toLowerCase().startsWith('/pay/')
    ? rawPayPath.slice('/pay/'.length).split('/')[0] || ''
    : null;
  const isPayRootRoute = normalizedPath === '/pay';
  const isAdminGlobalRoute =
    normalizedPath === '/admin' ||
    normalizedPath === '/admin/global' ||
    normalizedPath === '/admin/knowledge' ||
    normalizedPath === '/admin/users' ||
    normalizedPath === '/admin/agents' ||
    normalizedPath === '/admin/staff';
  const isUnifiedSupportRoute = normalizedPath === '/support';
  const isKnowledgeBaseFaqRoute =
    normalizedPath === '/faq' ||
    normalizedPath === '/help';
  const isKitsCatalogRoute = normalizedPath === '/kits' || normalizedPath === '/products';
  const kitDetailProductId = normalizedPath.startsWith('/kits/')
    ? normalizedPath.slice('/kits/'.length)
    : normalizedPath.startsWith('/products/')
    ? normalizedPath.slice('/products/'.length)
    : null;
  const isBillingPolicyRoute =
    normalizedPath === '/billing-policy' ||
    normalizedPath === '/terms/billing-policy' ||
    normalizedPath === '/legal/billing-policy';
  const isTopUpStarlinkRoute =
    normalizedPath === '/top-up-starlink' || normalizedPath === '/top-up';
  const isOrderCanceledRoute = normalizedPath === '/order-canceled';
  const isTrackOrderRoute = normalizedPath === '/track' || normalizedPath === '/track-order';
  const isCompanyProfileRoute =
    normalizedPath === '/company-profile' ||
    normalizedPath === '/corporate-profile' ||
    normalizedPath === '/ds-softbank' ||
    normalizedPath === '/about';
  const subscriberInvoiceId = normalizedPath.startsWith('/invoice/')
    ? parsedRoute.basePath.replace(/\/+$/, '').slice('/invoice/'.length).split('/')[0] || null
    : null;
  const isStorefrontHomeRoute =
    normalizedPath === '/' ||
    normalizedPath === '' ||
    normalizedPath === '/dslink' ||
    normalizedPath === '/devsparksoft';

  // Public Retailer Routes (/retailer, /BD/, /USA/, /<COUNTRY>/<lang>/)
  const isPublicRetailerRoute = Boolean(
    retailerPublicRoute &&
      (retailerPublicRoute.kind === 'worldwide' || retailerPublicRoute.kind === 'country')
  );

  // Private Retailer Portal Routes (/retailer/portal, /retailer/login, /retailer/set-password, /retailer/*, /sub, /sub/*)
  const isRetailerSubdomainRoot =
    typeof window !== 'undefined' &&
    (window.location.hostname.toLowerCase().startsWith('retailer.') ||
      window.location.hostname.toLowerCase().startsWith('reseller.') ||
      window.location.hostname.toLowerCase().startsWith('sub.')) &&
    normalizedPath === '/';

  const isRetailerPortalRoute =
    isRetailerSubdomainRoot ||
    normalizedPath === '/sub' ||
    normalizedPath.startsWith('/sub/') ||
    normalizedPath.startsWith('/retailer/') ||
    normalizedPath.startsWith('/reseller/');

  const retailerPortalInitialView: 'portal' | 'login' | 'set_password' =
    normalizedPath.endsWith('/set-password') || normalizedPath.endsWith('/reset-password')
      ? 'set_password'
      : normalizedPath.endsWith('/login')
      ? 'login'
      : 'portal';

  const isKnownCurrentRoute =
    isRetailerSubdomainRoot ||
    isPublicRetailerRoute ||
    isRetailerPortalRoute ||
    isKnownSiteRoute(currentPath);
  const hideFloatingPwaButton =
    isCartRoute ||
    isUnifiedSupportRoute ||
    Boolean(payToken) ||
    isPayRootRoute ||
    isPromoRoute ||
    isRentalRoute ||
    isRetailerPortalRoute ||
    isAdminGlobalRoute ||
    normalizedPath === '/admin' ||
    normalizedPath.startsWith('/admin/') ||
    normalizedPath.startsWith('/checkout');

  return (
    <>
      <Preloader3D disabled={Boolean(subscriberInvoiceId)} />
      <BrandingFixer />
      <OfflineIndicator />
      {!payToken && !isPayRootRoute && !isAdminGlobalRoute && !isUnifiedSupportRoute && (
        <OrderConfirmedPopup onNavigate={navigateTo} />
      )}
      {!hideFloatingPwaButton && <PWAInstallButton variant="floating" />}
      {!payToken && !isPayRootRoute && !subscriberInvoiceId && !isUnifiedSupportRoute && (
        <DSLinkAIChatWidget mode="widget" onNavigate={navigateTo} />
      )}
      {!isKnownCurrentRoute ? (
        <div className="min-h-screen bg-[#04070c] text-slate-100 flex flex-col">
          <SiteHeader onNavigate={navigateTo} />
          <main
            id="main-content"
            className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-16 sm:py-24 flex flex-col justify-center space-y-6"
          >
            <span className="inline-flex w-fit items-center px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-xs font-mono font-bold uppercase tracking-wider">
              HTTP 404 · Not Found
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Page Not Found (404)
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              The page you requested could not be found on DevSpark Link (DSLink). Explore our Starlink kits, rental offer, or return to the homepage.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigateTo('/')}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm transition-colors cursor-pointer"
              >
                Back to Homepage
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/kits')}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#0b0f17] hover:bg-slate-800 border border-slate-600 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Browse Starlink Kits
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/rental')}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#0b0f17] hover:bg-slate-800 border border-slate-600 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
              >
                Starlink Rental Kit
              </button>
            </div>
          </main>
          <Footer />
        </div>
      ) : isPublicRetailerRoute && retailerPublicRoute ? (
        <RetailerPublicPage
          mode={retailerPublicRoute.kind === 'country' ? 'country' : 'worldwide'}
          countrySlug={retailerPublicRoute.country?.slug}
          lang={retailerPublicRoute.lang}
          onNavigate={navigateTo}
        />
      ) : isRetailerPortalRoute ? (
        <RetailerPortalPage
          initialView={retailerPortalInitialView}
          onNavigate={navigateTo}
        />
      ) : isLegalCenterRoute ? (
        <LegalCenterPage
          onNavigate={navigateTo}
          onBackToMainSite={() => navigateTo('/')}
        />
      ) : isCompanyProfileRoute ? (
        <CompanyProfilePage
          onNavigate={navigateTo}
          onBackToMainSite={() => navigateTo('/')}
        />
      ) : legalSubSlug ? (
        <LegalPolicyDetailPage
          slug={legalSubSlug}
          onNavigate={navigateTo}
          onBackToMainSite={() => navigateTo('/')}
        />
      ) : isWarrantyRoute ? (
        <WarrantyPortalPage onNavigate={navigateTo} />
      ) : isRoamingRoute ? (
        <RoamingGuaranteePage initialSection="roaming" onNavigate={navigateTo} />
      ) : isRefundRoute ? (
        <RoamingGuaranteePage initialSection="refund" onNavigate={navigateTo} />
      ) : isWorldwideDeliveryRoute ? (
        <WorldwideDeliveryPage regionMode="global" onNavigate={navigateTo} />
      ) : isBangladeshRoute ? (
        <WorldwideDeliveryPage regionMode="bangladesh" onNavigate={navigateTo} />
      ) : isMyanmarRoute ? (
        <WorldwideDeliveryPage regionMode="myanmar" onNavigate={navigateTo} />
      ) : isCartRoute ? (
        <CartCheckoutPage onNavigate={navigateTo} />
      ) : payToken !== null || isPayRootRoute ? (
        <DSLinkPayPage token={payToken || ''} onNavigate={navigateTo} />
      ) : isKitsCatalogRoute ? (
        <KitsCatalogPage
          onNavigate={navigateTo}
          onBackToMainSite={() => navigateTo('/')}
        />
      ) : kitDetailProductId ? (
        <KitDetailPage
          productId={kitDetailProductId}
          onNavigate={navigateTo}
          onBackToMainSite={() => navigateTo('/')}
        />
      ) : isAdminGlobalRoute ? (
        <AdminGlobalHubPage onNavigate={navigateTo} />
      ) : isUnifiedSupportRoute ? (
        <DSLinkAIChatWidget mode="page" onNavigate={navigateTo} />
      ) : isKnowledgeBaseFaqRoute ? (
        <KnowledgeBaseFaqPage onNavigate={navigateTo} />
      ) : isRentalPolicyRoute ? (
        <RentalPolicyPage
          onBackToMainSite={() => navigateTo('/')}
        />
      ) : isRentalRoute ? (
        <RentalPlanPage
          onNavigate={navigateTo}
          onBackToMainSite={() => navigateTo('/')}
        />
      ) : isPriceSyndicateRoute ? (
        <PriceSyndicateAlertPage
          onBackToMainSite={() => navigateTo('/')}
        />
      ) : isRedPolicyRoute ? (
        <RedPolicyAlertPage
          onBackToMainSite={() => navigateTo('/')}
        />
      ) : isTopUpStarlinkRoute ? (
        <TopUpStarlinkPage />
      ) : isOrderCanceledRoute ? (
        <OrderCanceledPage onNavigate={navigateTo} />
      ) : isTrackOrderRoute ? (
        <TrackOrderPage onNavigate={navigateTo} onBackToMainSite={() => navigateTo('/')} />
      ) : isBillingPolicyRoute ? (
        <BillingPolicyPage />
      ) : subscriberInvoiceId ? (
        <SubscriberInvoiceViewPage invoiceId={subscriberInvoiceId} />
      ) : isPromoRoute ? (
        <PromosCheckoutPage
          onNavigate={navigateTo}
          onBackToMainSite={() => navigateTo('/')}
        />
      ) : (
        <StorefrontHomePage onNavigate={navigateTo} />
      )}
    </>
  );
}
