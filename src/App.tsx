import React, { Suspense, lazy, useState, useEffect } from 'react';
import { StorefrontHomePage } from './pages/StorefrontHomePage';
const DSLinkAIChatWidget = lazy(() =>
  import('./components/DSLinkAIChatWidget').then((m) => ({ default: m.DSLinkAIChatWidget }))
);
const CustomerAccountPage = lazy(() =>
  import('./pages/CustomerAccountPage').then((m) => ({ default: m.CustomerAccountPage }))
);
import {
  buildCountryRetailerPath,
  getRetailerLanguageMeta,
  parsePublicRetailerRoute,
} from './data/isoCountries';
import { OrderConfirmedPopup } from './components/OrderConfirmedPopup';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Preloader3D } from './components/Preloader3D';
import { SiteHeader } from './components/SiteHeader';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { useIpGeolocationLanguage } from './hooks/useIpGeolocationLanguage';
import {
  GSC_VERIFICATION_CODE,
  OFFICIAL_FAVICON_LOGO_URL,
  OFFICIAL_HEADER_LOGO_URL,
  SupportedDomain,
  resolveDomainFromRequest,
} from './lib/domainShared';
import { getLocalizedRouteSeo } from './lib/multilingualSeo';
import { buildLocalePath, isKnownSiteRoute, parseLocalePath } from './lib/localeRouting';
import { isAdminGlobalPathname } from './lib/adminAccessMode';
import { LANGUAGE_LABELS } from './lib/i18n';
import './lib/pricingConfig';
import './lib/shippingConfig';
import './lib/currencyConfig';
import './lib/cartStore';

// Code-split secondary pages so mobile screens download a lightweight initial bundle on first load
const PromosCheckoutPage = lazy(() =>
  import('./pages/PromosCheckout').then((m) => ({ default: m.PromosCheckoutPage }))
);
const RedPolicyAlertPage = lazy(() =>
  import('./pages/RedPolicyAlert').then((m) => ({ default: m.RedPolicyAlertPage }))
);
const PriceSyndicateAlertPage = lazy(() =>
  import('./pages/PriceSyndicateAlert').then((m) => ({ default: m.PriceSyndicateAlertPage }))
);
const RentalPlanPage = lazy(() =>
  import('./pages/RentalPlan').then((m) => ({ default: m.RentalPlanPage }))
);
const ChristmasOfferPage = lazy(() =>
  import('./pages/ChristmasOfferPage').then((m) => ({ default: m.ChristmasOfferPage }))
);
const RentalPolicyPage = lazy(() =>
  import('./pages/RentalPolicy').then((m) => ({ default: m.RentalPolicyPage }))
);
const LegalCenterPage = lazy(() =>
  import('./pages/LegalCenter').then((m) => ({ default: m.LegalCenterPage }))
);
const LegalPolicyDetailPage = lazy(() =>
  import('./pages/LegalPolicyDetail').then((m) => ({ default: m.LegalPolicyDetailPage }))
);
const WarrantyPortalPage = lazy(() =>
  import('./pages/WarrantyPortal').then((m) => ({ default: m.WarrantyPortalPage }))
);
const RoamingGuaranteePage = lazy(() =>
  import('./pages/RoamingGuaranteePage').then((m) => ({ default: m.RoamingGuaranteePage }))
);
const WorldwideDeliveryPage = lazy(() =>
  import('./pages/WorldwideDeliveryPage').then((m) => ({ default: m.WorldwideDeliveryPage }))
);
const CartCheckoutPage = lazy(() =>
  import('./pages/CartCheckoutPage').then((m) => ({ default: m.CartCheckoutPage }))
);
const AdminGlobalHubPage = lazy(() =>
  import('./pages/AdminGlobalHub').then((m) => ({ default: m.AdminGlobalHubPage }))
);
const EmployeePortalPage = lazy(() =>
  import('./pages/EmployeePortalPage').then((m) => ({ default: m.EmployeePortalPage }))
);
const RetailerPublicPage = lazy(() =>
  import('./pages/RetailerPublicPage').then((m) => ({ default: m.RetailerPublicPage }))
);
const RetailerPortalPage = lazy(() =>
  import('./pages/RetailerPortalPage').then((m) => ({ default: m.RetailerPortalPage }))
);
const KitsCatalogPage = lazy(() =>
  import('./pages/KitsCatalogPage').then((m) => ({ default: m.KitsCatalogPage }))
);
const KitDetailPage = lazy(() =>
  import('./pages/KitDetailPage').then((m) => ({ default: m.KitDetailPage }))
);
const DSLinkPayPage = lazy(() =>
  import('./pages/DSLinkPayPage').then((m) => ({ default: m.DSLinkPayPage }))
);
const BillingPolicyPage = lazy(() => import('./pages/BillingPolicyPage'));
const SubscriberInvoiceViewPage = lazy(() => import('./pages/SubscriberInvoiceViewPage'));
const TopUpStarlinkPage = lazy(() => import('./pages/TopUpStarlinkPage'));
const OrderCanceledPage = lazy(() =>
  import('./pages/OrderCanceledPage').then((m) => ({ default: m.OrderCanceledPage }))
);
const TrackOrderPage = lazy(() =>
  import('./pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage }))
);
const KnowledgeBaseFaqPage = lazy(() =>
  import('./pages/KnowledgeBaseFaqPage').then((m) => ({ default: m.KnowledgeBaseFaqPage }))
);
const CompanyProfilePage = lazy(() =>
  import('./pages/CompanyProfilePage').then((m) => ({ default: m.CompanyProfilePage }))
);
const WifiBillLandingPage = lazy(() =>
  import('./pages/WifiBillLandingPage').then((m) => ({ default: m.WifiBillLandingPage }))
);
const WifiBillAuthPage = lazy(() =>
  import('./pages/WifiBillAuthPage').then((m) => ({ default: m.WifiBillAuthPage }))
);
const WifiBillMerchantDashboardPage = lazy(() =>
  import('./pages/WifiBillMerchantDashboardPage').then((m) => ({
    default: m.WifiBillMerchantDashboardPage,
  }))
);
const WifiBillCaptivePortalPage = lazy(() =>
  import('./pages/WifiBillCaptivePortalPage').then((m) => ({
    default: m.WifiBillCaptivePortalPage,
  }))
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      className="min-h-[100dvh] w-full flex flex-col items-center justify-center bg-[#04070c] text-slate-100 select-none"
    >
      <div
        aria-hidden="true"
        className="w-8 h-8 rounded-full border-[2.5px] border-slate-800 border-t-cyan-400 animate-spin"
      />
      <div className="mt-3.5 text-xs font-bold tracking-[0.22em] uppercase text-slate-200">
        DEVSPARK <span className="text-cyan-400">LINK</span>
      </div>
    </div>
  );
}

/**
 * BrandingFixer: Enforces official DEVSPARK LINK / DSLINK / DEV SPARK SOFT LIMITED
 * favicon, brand asset integrity, and smooth mobile/PWA vertical touch scrolling.
 */
function BrandingFixer() {
  useEffect(() => {
    // One-time lightweight check on mount (no expensive subtree MutationObserver)
    const iconLinks = document.querySelectorAll('link[rel*="icon"]');
    iconLinks.forEach((link) => {
      const href = link.getAttribute('href') || '';
      if (href.includes('wvr3yrds') || href.includes('favicon-devspark')) {
        link.setAttribute('href', OFFICIAL_FAVICON_LOGO_URL);
        link.setAttribute('type', 'image/png');
      }
    });

    const images = document.querySelectorAll('img');
    images.forEach((img) => {
      const lowerSrc = (img.getAttribute('src') || '').toLowerCase();
      if (lowerSrc.includes('wvr3yrds')) {
        img.src = OFFICIAL_HEADER_LOGO_URL;
        img.alt = 'DEVSPARK LINK — DSLINK | DEV SPARK SOFT LIMITED';
        img.removeAttribute('srcset');
      }
    });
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
  const [, setIsPreloadingPage] = useState<boolean>(false);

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
      rawPathPart === '/wifibill' ||
      rawPathPart.startsWith('/wifibill/') ||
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

    // Non-blocking route switch for instant mobile/PWA navigation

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

    const handleDocumentLinkClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (
        anchor.target &&
        anchor.target.toLowerCase() !== '_self'
      ) {
        return;
      }
      if (anchor.hasAttribute('download')) return;
      const rawHref = anchor.getAttribute('href') || '';
      if (
        !rawHref ||
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('javascript:')
      ) {
        return;
      }
      try {
        const url = new URL(anchor.href, window.location.origin);
        if (url.origin !== window.location.origin) return;
        if (
          url.pathname.startsWith('/api/') ||
          url.pathname.startsWith('/assets/') ||
          /\.(pdf|png|jpg|jpeg|webp|svg|ico|xml|txt|json)$/i.test(url.pathname)
        ) {
          return;
        }
        if (
          url.pathname === window.location.pathname &&
          url.search === window.location.search &&
          url.hash
        ) {
          return;
        }
        e.preventDefault();
        window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
        handleLocationChange();
      } catch {
        // Ignore malformed hrefs
      }
    };

    window.addEventListener('popstate', handleLocationChange);
    document.addEventListener('click', handleDocumentLinkClick);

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

    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      document.removeEventListener('click', handleDocumentLinkClick);
      history.pushState = originalPushState;
      history.replaceState = originalReplaceState;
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
  const isChristmasOfferRoute =
    normalizedPath === '/christmas-offer' || normalizedPath === '/christmas-2026';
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
  const internationalCountryRouteMap: Record<string, string> = {
    '/starlink-india': 'IN',
    '/starlink-iran': 'IR',
    '/starlink-jordan': 'JO',
    '/starlink-yemen': 'YE',
    '/starlink-israel': 'IL',
    '/starlink-russia': 'RU',
    '/starlink-ukraine': 'UA',
    '/starlink-uk': 'GB',
    '/starlink-united-kingdom': 'GB',
  };
  const targetedInternationalCountry = internationalCountryRouteMap[normalizedPath] || null;
  const isCartRoute = normalizedPath === '/cart' || normalizedPath === '/checkout';
  const rawPayPath = parsedRoute.basePath.replace(/\/+$/, '');
  const payToken = rawPayPath.toLowerCase().startsWith('/pay/')
    ? rawPayPath.slice('/pay/'.length).split('/')[0] || ''
    : null;
  const isPayRootRoute = normalizedPath === '/pay';
  const isAdminGlobalRoute = isAdminGlobalPathname(normalizedPath);
  const isEmployeePortalRoute = normalizedPath === '/employee' || normalizedPath.startsWith('/employee/');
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
  const isPrivacyShortcutRoute = normalizedPath === '/privacy';
  const isTermsShortcutRoute = normalizedPath === '/terms';
  const isCustomerAccountRoute =
    normalizedPath === '/account' ||
    normalizedPath === '/account/' ||
    normalizedPath === '/profile' ||
    normalizedPath === '/login' ||
    normalizedPath === '/register' ||
    normalizedPath === '/forgot-password';
  const customerAccountInitialMode: 'login' | 'register' | 'forgot' | 'account' =
    normalizedPath === '/register'
      ? 'register'
      : normalizedPath === '/forgot-password'
      ? 'forgot'
      : normalizedPath === '/login'
      ? 'login'
      : 'account';
  const isOrderSuccessRoute =
    normalizedPath === '/order-success' || normalizedPath.startsWith('/order-success/');
  const isOffersShortcutRoute = normalizedPath === '/offers';
  const isPackagesShortcutRoute =
    normalizedPath === '/packages' || normalizedPath === '/services';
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

  const isWifiBillSubdomainPortal =
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase().includes('.wifibill.') &&
    normalizedPath === '/';

  const isWifiBillLandingRoute = normalizedPath === '/wifibill';
  const isWifiBillRegisterRoute = normalizedPath === '/wifibill/register';
  const isWifiBillLoginRoute = normalizedPath === '/wifibill/login';
  const isWifiBillDashboardRoute =
    normalizedPath === '/wifibill/dashboard' ||
    normalizedPath.startsWith('/wifibill/dashboard/') ||
    normalizedPath === '/wifibill/routers' ||
    normalizedPath.startsWith('/wifibill/routers/') ||
    normalizedPath === '/wifibill/customers' ||
    normalizedPath.startsWith('/wifibill/customers/') ||
    normalizedPath === '/wifibill/vouchers' ||
    normalizedPath.startsWith('/wifibill/vouchers/') ||
    normalizedPath === '/wifibill/packages' ||
    normalizedPath.startsWith('/wifibill/packages/') ||
    normalizedPath === '/wifibill/payments' ||
    normalizedPath.startsWith('/wifibill/payments/') ||
    normalizedPath === '/wifibill/covers' ||
    normalizedPath.startsWith('/wifibill/covers/') ||
    normalizedPath === '/wifibill/announcements' ||
    normalizedPath.startsWith('/wifibill/announcements/') ||
    normalizedPath === '/wifibill/builder' ||
    normalizedPath.startsWith('/wifibill/builder/') ||
    normalizedPath === '/wifibill/settings' ||
    normalizedPath.startsWith('/wifibill/settings/');
  const wifiBillDashboardInitialTab:
    | 'overview'
    | 'routers'
    | 'packages'
    | 'vouchers'
    | 'customers'
    | 'payments'
    | 'covers'
    | 'announcements'
    | 'builder'
    | 'branding' =
    normalizedPath.startsWith('/wifibill/routers')
      ? 'routers'
      : normalizedPath.startsWith('/wifibill/customers')
      ? 'customers'
      : normalizedPath.startsWith('/wifibill/vouchers')
      ? 'vouchers'
      : normalizedPath.startsWith('/wifibill/packages')
      ? 'packages'
      : normalizedPath.startsWith('/wifibill/payments')
      ? 'payments'
      : normalizedPath.startsWith('/wifibill/covers')
      ? 'covers'
      : normalizedPath.startsWith('/wifibill/announcements')
      ? 'announcements'
      : normalizedPath.startsWith('/wifibill/builder')
      ? 'builder'
      : normalizedPath.startsWith('/wifibill/settings')
      ? 'branding'
      : 'overview';
  const isWifiBillAdminRoute =
    normalizedPath === '/wifibill/admin' || normalizedPath.startsWith('/wifibill/admin/');
  useEffect(() => {
    if (!isWifiBillAdminRoute || typeof window === 'undefined') return;
    window.history.replaceState({}, '', `/hugli/wifibill-admin${window.location.search}`);
    setCurrentPath(`/hugli/wifibill-admin${window.location.search}`);
  }, [isWifiBillAdminRoute]);
  const wifiBillPortalSlug = isWifiBillSubdomainPortal
    ? '_host'
    : normalizedPath.startsWith('/wifibill/portal/')
    ? parsedRoute.basePath.replace(/\/+$/, '').slice('/wifibill/portal/'.length).split('/')[0] || ''
    : null;
  const isWifiBillWorkspaceOrPortal =
    isWifiBillSubdomainPortal ||
    isWifiBillDashboardRoute ||
    isWifiBillAdminRoute ||
    wifiBillPortalSlug !== null;
  const isAnyWifiBillRoute =
    isWifiBillWorkspaceOrPortal ||
    isWifiBillLandingRoute ||
    isWifiBillRegisterRoute ||
    isWifiBillLoginRoute;

  const isKnownCurrentRoute =
    isAnyWifiBillRoute ||
    isRetailerSubdomainRoot ||
    isPublicRetailerRoute ||
    isRetailerPortalRoute ||
    isKnownSiteRoute(currentPath);

  const showMobileBottomNav =
    !isWifiBillWorkspaceOrPortal &&
    !Boolean(payToken) &&
    !isPayRootRoute &&
    !Boolean(subscriberInvoiceId) &&
    !isAdminGlobalRoute &&
    !normalizedPath.startsWith('/hugli/') &&
    !isRetailerPortalRoute &&
    !isUnifiedSupportRoute &&
    !isTopUpStarlinkRoute;

  return (
    <>
      <Preloader3D
        disabled={Boolean(subscriberInvoiceId) || Boolean(payToken) || isPayRootRoute}
        routeKey={normalizedPath}
        onLoadingChange={setIsPreloadingPage}
      />
      <BrandingFixer />
      <OfflineIndicator hasMobileBottomNav={showMobileBottomNav} />
      <div
        className={
          showMobileBottomNav
            ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-0'
            : ''
        }
      >
        {!payToken && !isPayRootRoute && !isAdminGlobalRoute && !isUnifiedSupportRoute && !isAnyWifiBillRoute && (
          <OrderConfirmedPopup onNavigate={navigateTo} />
        )}
        {!payToken && !isPayRootRoute && !subscriberInvoiceId && !isAdminGlobalRoute && !isUnifiedSupportRoute && !isAnyWifiBillRoute && (
          <Suspense fallback={null}>
            <DSLinkAIChatWidget
              mode="widget"
              onNavigate={navigateTo}
              hasMobileBottomNav={showMobileBottomNav}
            />
          </Suspense>
        )}
        <Suspense fallback={<RouteLoadingFallback />}>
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
        ) : isLegalCenterRoute || isTermsShortcutRoute ? (
          <LegalCenterPage
            onNavigate={navigateTo}
            onBackToMainSite={() => navigateTo('/')}
          />
        ) : isPrivacyShortcutRoute ? (
          <LegalPolicyDetailPage
            slug="privacy-policy"
            onNavigate={navigateTo}
            onBackToMainSite={() => navigateTo('/')}
          />
        ) : isCustomerAccountRoute ? (
          <CustomerAccountPage
            initialMode={customerAccountInitialMode}
            onNavigate={navigateTo}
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
        ) : targetedInternationalCountry ? (
          <WorldwideDeliveryPage
            regionMode="global"
            countryCodeProp={targetedInternationalCountry}
            onNavigate={navigateTo}
          />
        ) : isCartRoute ? (
          <CartCheckoutPage onNavigate={navigateTo} />
        ) : payToken !== null || isPayRootRoute ? (
          <DSLinkPayPage token={payToken || ''} onNavigate={navigateTo} />
        ) : isKitsCatalogRoute || isPackagesShortcutRoute ? (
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
        ) : isEmployeePortalRoute ? (
          <EmployeePortalPage />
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
        ) : isChristmasOfferRoute || isOffersShortcutRoute ? (
          <ChristmasOfferPage onNavigate={navigateTo} />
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
        ) : isTrackOrderRoute || isOrderSuccessRoute ? (
          <TrackOrderPage onNavigate={navigateTo} onBackToMainSite={() => navigateTo('/')} />
        ) : isBillingPolicyRoute ? (
          <BillingPolicyPage />
        ) : subscriberInvoiceId ? (
          <SubscriberInvoiceViewPage invoiceId={subscriberInvoiceId} />
        ) : isWifiBillLandingRoute ? (
          <WifiBillLandingPage onNavigate={navigateTo} />
        ) : isWifiBillRegisterRoute ? (
          <WifiBillAuthPage initialMode="register" onNavigate={navigateTo} />
        ) : isWifiBillLoginRoute ? (
          <WifiBillAuthPage initialMode="login" onNavigate={navigateTo} />
        ) : isWifiBillDashboardRoute ? (
          <WifiBillMerchantDashboardPage
            initialTab={wifiBillDashboardInitialTab}
            onNavigate={navigateTo}
          />
        ) : isWifiBillAdminRoute ? (
          <AdminGlobalHubPage onNavigate={navigateTo} />
        ) : wifiBillPortalSlug !== null ? (
          <WifiBillCaptivePortalPage slug={wifiBillPortalSlug || '_host'} onNavigate={navigateTo} />
        ) : isPromoRoute ? (
          <PromosCheckoutPage
            onNavigate={navigateTo}
            onBackToMainSite={() => navigateTo('/')}
          />
        ) : (
          <StorefrontHomePage onNavigate={navigateTo} />
        )}
        </Suspense>
        {showMobileBottomNav && (
          <MobileBottomNav currentPath={normalizedPath} onNavigate={navigateTo} />
        )}
      </div>
    </>
  );
}
