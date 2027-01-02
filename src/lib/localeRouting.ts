import type { AppLanguage } from './i18n';
import { DEFAULT_CENTRAL_PRODUCTS } from './pricingShared';
import { resolveLegalPolicySeoBySlug } from '../data/legalPolicySeoMeta';
import { parsePublicRetailerRoute } from '../data/isoCountries';

export type PublishedSeoLanguage = 'en' | 'bn' | 'my' | 'zh-CN';

export interface PublishedLocaleConfig {
  code: PublishedSeoLanguage;
  /** URL path prefix without trailing slash. Empty string for default locale (en). */
  prefix: '' | '/bn' | '/my' | '/zh-hans';
  /** First path segment (lowercase), empty for default locale. */
  segment: '' | 'bn' | 'my' | 'zh-hans';
  /** Valid BCP-47 tag for <html lang="..."> */
  htmlLang: 'en' | 'bn' | 'my' | 'zh-Hans';
  /** Valid BCP-47 tag for <link rel="alternate" hreflang="..."> */
  hreflang: 'en' | 'bn' | 'my' | 'zh-Hans';
  /** Open Graph locale tag */
  ogLocale: 'en_US' | 'bn_BD' | 'my_MM' | 'zh_CN';
  /** Native display label */
  label: string;
  /** English display name */
  englishName: string;
  isDefault: boolean;
}

export const PUBLISHED_SEO_LOCALES: readonly PublishedLocaleConfig[] = [
  {
    code: 'en',
    prefix: '',
    segment: '',
    htmlLang: 'en',
    hreflang: 'en',
    ogLocale: 'en_US',
    label: 'English',
    englishName: 'English',
    isDefault: true,
  },
  {
    code: 'bn',
    prefix: '/bn',
    segment: 'bn',
    htmlLang: 'bn',
    hreflang: 'bn',
    ogLocale: 'bn_BD',
    label: 'বাংলা',
    englishName: 'Bangla',
    isDefault: false,
  },
  {
    code: 'my',
    prefix: '/my',
    segment: 'my',
    htmlLang: 'my',
    hreflang: 'my',
    ogLocale: 'my_MM',
    label: 'မြန်မာ',
    englishName: 'Burmese',
    isDefault: false,
  },
  {
    code: 'zh-CN',
    prefix: '/zh-hans',
    segment: 'zh-hans',
    htmlLang: 'zh-Hans',
    hreflang: 'zh-Hans',
    ogLocale: 'zh_CN',
    label: '中文 (简体)',
    englishName: 'Chinese (Simplified)',
    isDefault: false,
  },
] as const;

export const PUBLISHED_LOCALE_BY_CODE: Record<PublishedSeoLanguage, PublishedLocaleConfig> = {
  en: PUBLISHED_SEO_LOCALES[0],
  bn: PUBLISHED_SEO_LOCALES[1],
  my: PUBLISHED_SEO_LOCALES[2],
  'zh-CN': PUBLISHED_SEO_LOCALES[3],
};

export function isPublishedSeoLanguage(lang?: string | null): lang is PublishedSeoLanguage {
  return lang === 'en' || lang === 'bn' || lang === 'my' || lang === 'zh-CN';
}

export function getPublishedLocaleConfig(lang?: string | null): PublishedLocaleConfig {
  if (lang && isPublishedSeoLanguage(lang)) {
    return PUBLISHED_LOCALE_BY_CODE[lang];
  }
  return PUBLISHED_LOCALE_BY_CODE.en;
}

export interface ParsedLocalePath {
  /** Resolved published SEO language for this URL */
  locale: PublishedSeoLanguage;
  /** Published locale metadata */
  localeConfig: PublishedLocaleConfig;
  /** Locale URL prefix ('', '/bn', '/my', '/zh-hans') */
  prefix: '' | '/bn' | '/my' | '/zh-hans';
  /** Route path without locale prefix, always starting with '/' (e.g. '/', '/rental', '/Legal/rental-policy') */
  basePath: string;
  /** True when the URL contained an explicit locale prefix segment */
  hasExplicitPrefix: boolean;
  /** Present when the incoming URL should 301-redirect to a canonical locale URL (e.g. /en -> /, /zh-cn -> /zh-hans) */
  canonicalRedirectPath?: string;
}

/**
 * Parses a URL pathname into its published locale and locale-stripped base path.
 * Never inspects IP geolocation; URL alone controls the locale route.
 */
export function parseLocalePath(pathnameInput?: string | null): ParsedLocalePath {
  const cleanRaw = (pathnameInput || '/').split('?')[0].split('#')[0] || '/';
  const normalizedSlash = cleanRaw.startsWith('/') ? cleanRaw : `/${cleanRaw}`;
  const withoutTrailing =
    normalizedSlash.length > 1 ? normalizedSlash.replace(/\/+$/, '') : '/';

  const parts = withoutTrailing.split('/').filter(Boolean);
  const firstSegmentRaw = parts[0] || '';
  const firstSegment = firstSegmentRaw.toLowerCase();
  let restPath = parts.length > 1 ? `/${parts.slice(1).join('/')}` : '/';

  const canonicalizeLegacyRetailerRest = (p: string): { path: string; redirected: boolean } => {
    const low = p.toLowerCase();
    if (
      low === '/resell' ||
      low === '/resell/authorized-retailer' ||
      low === '/resell/business-partnership' ||
      low.startsWith('/resell/') ||
      low === '/reseller'
    ) {
      return { path: '/retailer', redirected: true };
    }
    if (low === '/reseller/login') {
      return { path: '/retailer/login', redirected: true };
    }
    if (low === '/reseller/set-password' || low === '/reseller/reset-password') {
      return { path: '/retailer/set-password', redirected: true };
    }
    if (low.startsWith('/reseller/')) {
      return { path: '/retailer/portal', redirected: true };
    }
    return { path: p, redirected: false };
  };

  const isUnprefixedPublicCanonical = (p: string): boolean => {
    const low = p.toLowerCase();
    return low === '/wifibill' || low === '/retailer';
  };

  if (firstSegmentRaw === 'bn' || (firstSegment === 'bn' && firstSegmentRaw !== 'BN')) {
    const config = PUBLISHED_LOCALE_BY_CODE.bn;
    const legacy = canonicalizeLegacyRetailerRest(restPath);
    restPath = legacy.path;
    const isPrivateTarget = restPath.toLowerCase().startsWith('/retailer/portal') ||
      restPath.toLowerCase().startsWith('/retailer/login') ||
      restPath.toLowerCase().startsWith('/retailer/set-password');
    const isUnprefixed = isPrivateTarget || isUnprefixedPublicCanonical(restPath);
    const canonical = isUnprefixed ? restPath : restPath === '/' ? '/bn' : `/bn${restPath}`;
    return {
      locale: 'bn',
      localeConfig: config,
      prefix: '/bn',
      basePath: restPath,
      hasExplicitPrefix: true,
      ...(firstSegmentRaw !== 'bn' || legacy.redirected || isUnprefixed ? { canonicalRedirectPath: canonical } : {}),
    };
  }

  if (firstSegmentRaw === 'my' || (firstSegment === 'my' && firstSegmentRaw !== 'MY')) {
    const config = PUBLISHED_LOCALE_BY_CODE.my;
    const legacy = canonicalizeLegacyRetailerRest(restPath);
    restPath = legacy.path;
    const isPrivateTarget = restPath.toLowerCase().startsWith('/retailer/portal') ||
      restPath.toLowerCase().startsWith('/retailer/login') ||
      restPath.toLowerCase().startsWith('/retailer/set-password');
    const isUnprefixed = isPrivateTarget || isUnprefixedPublicCanonical(restPath);
    const canonical = isUnprefixed ? restPath : restPath === '/' ? '/my' : `/my${restPath}`;
    return {
      locale: 'my',
      localeConfig: config,
      prefix: '/my',
      basePath: restPath,
      hasExplicitPrefix: true,
      ...(firstSegmentRaw !== 'my' || legacy.redirected || isUnprefixed ? { canonicalRedirectPath: canonical } : {}),
    };
  }

  if (firstSegment === 'zh-hans' || firstSegment === 'zh-cn' || firstSegment === 'zh') {
    const config = PUBLISHED_LOCALE_BY_CODE['zh-CN'];
    const legacy = canonicalizeLegacyRetailerRest(restPath);
    restPath = legacy.path;
    const isPrivateTarget = restPath.toLowerCase().startsWith('/retailer/portal') ||
      restPath.toLowerCase().startsWith('/retailer/login') ||
      restPath.toLowerCase().startsWith('/retailer/set-password');
    const isUnprefixed = isPrivateTarget || isUnprefixedPublicCanonical(restPath);
    const canonical = isUnprefixed ? restPath : restPath === '/' ? '/zh-hans' : `/zh-hans${restPath}`;
    const needsRedirect = firstSegmentRaw !== 'zh-hans' || legacy.redirected || isUnprefixed;
    return {
      locale: 'zh-CN',
      localeConfig: config,
      prefix: '/zh-hans',
      basePath: restPath,
      hasExplicitPrefix: true,
      ...(needsRedirect ? { canonicalRedirectPath: canonical } : {}),
    };
  }

  if (firstSegment === 'en') {
    const config = PUBLISHED_LOCALE_BY_CODE.en;
    const legacy = canonicalizeLegacyRetailerRest(restPath);
    restPath = legacy.path;
    return {
      locale: 'en',
      localeConfig: config,
      prefix: '',
      basePath: restPath,
      hasExplicitPrefix: true,
      canonicalRedirectPath: restPath,
    };
  }

  const rootLegacy = canonicalizeLegacyRetailerRest(withoutTrailing);
  return {
    locale: 'en',
    localeConfig: PUBLISHED_LOCALE_BY_CODE.en,
    prefix: '',
    basePath: rootLegacy.path,
    hasExplicitPrefix: false,
    ...(rootLegacy.redirected ? { canonicalRedirectPath: rootLegacy.path } : {}),
  };
}

/**
 * Strips any locale prefix from a path and returns the canonical route path for the target language,
 * while preserving any query string (?variant=bd-residential) and hash fragment (#retailer-apply-form).
 * Private/admin/API routes are never locale-prefixed.
 */
export function buildLocalePath(pathInput: string, targetLang: AppLanguage | string): string {
  const raw = String(pathInput || '/');
  const hashIdx = raw.indexOf('#');
  const hashPart = hashIdx >= 0 ? raw.slice(hashIdx) : '';
  const withoutHash = hashIdx >= 0 ? raw.slice(0, hashIdx) : raw;
  const queryIdx = withoutHash.indexOf('?');
  let queryPart = queryIdx >= 0 ? withoutHash.slice(queryIdx) : '';
  const pathnameOnly = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;

  const lowerPathOnly = pathnameOnly.toLowerCase().replace(/\/+$/, '');
  if (lowerPathOnly.endsWith('/resell/authorized-retailer') && !queryPart.includes('inquiry=')) {
    queryPart = queryPart ? `${queryPart}&inquiry=authorized-retailer` : '?inquiry=authorized-retailer';
  } else if (lowerPathOnly.endsWith('/resell/business-partnership') && !queryPart.includes('inquiry=')) {
    queryPart = queryPart ? `${queryPart}&inquiry=business-partnership` : '?inquiry=business-partnership';
  }

  const { basePath } = parseLocalePath(pathnameOnly || '/');
  const lower = basePath.toLowerCase();

  let localizedBase: string;
  if (
    lower.startsWith('/hugli') ||
    lower.startsWith('/admin') ||
    lower.startsWith('/pay') ||
    lower.startsWith('/api/') ||
    lower.startsWith('/assets/') ||
    lower === '/wifibill' ||
    lower.startsWith('/wifibill/') ||
    lower === '/retailer' ||
    lower.startsWith('/retailer/portal') ||
    lower.startsWith('/retailer/login') ||
    lower.startsWith('/retailer/set-password')
  ) {
    localizedBase = basePath;
  } else {
    const config = getPublishedLocaleConfig(targetLang);
    if (!config.prefix) {
      localizedBase = basePath === '' ? '/' : basePath;
    } else {
      localizedBase = basePath === '/' ? config.prefix : `${config.prefix}${basePath}`;
    }
  }

  return `${localizedBase}${queryPart}${hashPart}`;
}

/**
 * Returns true for private, account, admin, checkout, and utility paths
 * that must remain out of the XML sitemap and be marked noindex.
 */
export function isPrivateOrNonIndexablePath(pathnameInput?: string | null): boolean {
  const { basePath } = parseLocalePath(pathnameInput);
  const lower = basePath.toLowerCase();

  const exactNonIndexable = new Set([
    '/hugli',
    '/employee',
    '/admin',
    '/account',
    '/profile',
    '/cart',
    '/checkout',
    '/pay',
    '/single-checkout',
    '/promo',
    '/promos',
    '/login',
    '/register',
    '/forgot-password',
    '/delete-data',
    '/data-deletion-request',
    '/unsubscribe',
    '/track',
    '/dslink-portal',
    '/warranty-claim',
    '/refund-claim',
    '/reseller',
    '/reseller/portal',
    '/reseller/dashboard',
    '/reseller/login',
    '/reseller/register',
    '/reseller/reset-password',
    '/reseller/confirmation',
    '/resell/confirmation',
    '/retailer/portal',
    '/retailer/dashboard',
    '/retailer/login',
    '/retailer/set-password',
    '/retailer/reset-password',
    '/sub',
    '/sub/portal',
    '/sub/dashboard',
    '/sub/login',
    '/sub/set-password',
    '/sub/reset-password',
    '/order-success',
    '/invoice',
    '/invoices',
    '/wifibill/dashboard',
    '/wifibill/routers',
    '/wifibill/customers',
    '/wifibill/vouchers',
    '/wifibill/packages',
    '/wifibill/payments',
    '/wifibill/settings',
    '/wifibill/covers',
    '/wifibill/announcements',
    '/wifibill/builder',
    '/wifibill/admin',
    '/wifibill/portal',
  ]);

  if (exactNonIndexable.has(lower)) return true;

  const prefixNonIndexable = [
    '/hugli/',
    '/admin/',
    '/account/',
    '/checkout/',
    '/pay/',
    '/order-success/',
    '/invoice/',
    '/invoices/',
    '/track/',
    '/promo/',
    '/promos/',
    '/api/',
    '/reseller/',
    '/resell/confirmation/',
    '/retailer/portal/',
    '/retailer/dashboard/',
    '/retailer/login/',
    '/retailer/set-password/',
    '/retailer/reset-password/',
    '/sub/',
    '/wifibill/dashboard/',
    '/wifibill/routers/',
    '/wifibill/customers/',
    '/wifibill/vouchers/',
    '/wifibill/packages/',
    '/wifibill/payments/',
    '/wifibill/settings/',
    '/wifibill/covers/',
    '/wifibill/announcements/',
    '/wifibill/builder/',
    '/wifibill/admin/',
    '/wifibill/portal/',
  ];

  return prefixNonIndexable.some((p) => lower.startsWith(p));
}

const KNOWN_PUBLIC_EXACT_ROUTES = new Set([
  '/',
  '/devsparksoft',
  '/dslink',
  '/kits',
  '/products',
  '/rental',
  '/rental-plan',
  '/rent',
  '/christmas-offer',
  '/christmas-2026',
  '/roaming-packages',
  '/roaming',
  '/money-back',
  '/refund-policy',
  '/guarantee',
  '/worldwide-delivery',
  '/delivery',
  '/starlink-bangladesh',
  '/starlink-india',
  '/starlink-iran',
  '/starlink-jordan',
  '/starlink-yemen',
  '/starlink-israel',
  '/starlink-russia',
  '/starlink-ukraine',
  '/starlink-uk',
  '/starlink-united-kingdom',
  '/starlink-myanmar',
  '/warranty',
  '/warranty-policy',
  '/legal',
  '/rental-policy',
  '/terms/rental',
  '/terms/rental-policy',
  '/red-policy-alert',
  '/policy-alert',
  '/terms/red-policy-alert',
  '/price-syndicate-alert',
  '/syndicate-alert',
  '/rental-kit-alert',
  '/retailer',
  '/sub',
  '/resell',
  '/resell/authorized-retailer',
  '/resell/business-partnership',
  '/packages',
  '/services',
  '/offers',
  '/image-gallery',
  '/gallery',
  '/blog',
  '/partnerships',
  '/partnership',
  '/partners',
  '/affiliate',
  '/support',
  '/faq',
  '/help',
  '/privacy',
  '/terms',
  '/billing-policy',
  '/terms/billing-policy',
  '/legal/billing-policy',
  '/top-up-starlink',
  '/top-up',
  '/order-canceled',
  '/company-profile',
  '/corporate-profile',
  '/ds-softbank',
  '/about',
  '/wifibill',
  '/wifibill/register',
  '/wifibill/login',
]);

const KNOWN_CATALOG_PRODUCT_IDS = new Set([
  ...Object.keys(DEFAULT_CENTRAL_PRODUCTS).map((k) => k.toLowerCase()),
  'starlink-mini-bd-residential',
  'starlink-standard-v5',
  'standard-v5',
]);

/**
 * Returns true if the URL maps to an existing public or known private/transactional route.
 * Unknown paths return false so the server serves a real HTTP 404 with noindex.
 */
export function isKnownSiteRoute(pathnameInput?: string | null): boolean {
  const { basePath } = parseLocalePath(pathnameInput);
  const lower = basePath.toLowerCase();

  // Hide legacy /admin paths so automated scanners receive a real HTTP 404
  if (lower === '/admin' || lower.startsWith('/admin/')) return false;
  if (KNOWN_PUBLIC_EXACT_ROUTES.has(lower)) return true;
  if (isPrivateOrNonIndexablePath(basePath)) return true;

  if (lower.startsWith('/retailer/') || lower === '/sub' || lower.startsWith('/sub/') || lower.startsWith('/wifibill/')) {
    return true;
  }

  if (lower.startsWith('/kits/') || lower.startsWith('/products/')) {
    const slug = lower.startsWith('/kits/')
      ? lower.slice('/kits/'.length)
      : lower.slice('/products/'.length);
    return Boolean(slug && !slug.includes('/') && KNOWN_CATALOG_PRODUCT_IDS.has(slug));
  }

  if (lower.startsWith('/legal/')) {
    const slug = lower.slice('/legal/'.length);
    return Boolean(slug && resolveLegalPolicySeoBySlug(slug));
  }

  if (lower.startsWith('/blog/')) {
    const slug = lower.slice('/blog/'.length);
    return Boolean(slug && !slug.includes('/'));
  }

  // All 249 ISO country and published language retailer routes (/BD/, /USA/, /BD/en/, /USA/es/, etc.)
  const retailerMatch = parsePublicRetailerRoute(pathnameInput);
  if (retailerMatch) return true;

  return false;
}
