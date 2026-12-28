// @ts-nocheck
import { LEGAL_POLICIES, resolveLegalPolicyBySlug } from '../data/legalPolicies';
import { LEGAL_DIRECTORY_CATEGORIES } from '../data/legalDirectory';
import {
  GENERAL_FAQ_ITEMS,
  RENTAL_FAQ_ITEMS,
  buildFaqPageJsonLd,
  getLocalizedFaqEntries,
} from '../data/rentalFaqData';
import { buildHreflangLinks, getLocalizedRouteSeo } from './multilingualSeo';
import {
  PUBLISHED_SEO_LOCALES,
  PublishedSeoLanguage,
  buildLocalePath,
  isKnownSiteRoute,
  parseLocalePath,
} from './localeRouting';
import { getHeroGeoCopy, normalizeValidIsoCountry } from './heroGeoCopy';
import {
  CORE_FEATURED_VARIANT_IDS,
  DEFAULT_CENTRAL_PRODUCTS,
  GLOBAL_DELIVERY_COPY,
  RENTAL_TERMS_SUMMARY,
  formatBdt,
} from './pricingShared';
import {
  ISO_COUNTRIES,
  buildCountryRetailerPath,
  getRetailerLanguageMeta,
  parsePublicRetailerRoute,
  type IsoCountryRecord,
} from '../data/isoCountries';
import {
  formatRetailerHero,
  getRetailerTranslations,
} from '../data/retailerTranslations';
import {
  OFFICIAL_BRAND_LOGO_JPG,
  OFFICIAL_FAVICON_32,
  OFFICIAL_FAVICON_VERSION,
  PRODUCT_MEDIA_REGISTRY,
  RETAILER_APPLE_TOUCH_ICON,
  RETAILER_PWA_VERSION,
  TOP_UP_STARLINK_HERO_JPG,
  TOP_UP_STARLINK_HERO_WEBP_SRCSET,
} from './productMedia';
import { createDefaultBillingPackages } from './subscriberBillingTypes';
import { TOP_UP_FAQ_ITEMS } from './topUpConfig';

function buildCountryRetailerHreflang(
  origin: string,
  country: IsoCountryRecord
): Array<{ hreflang: string; href: string }> {
  const links: Array<{ hreflang: string; href: string }> = country.supportedLangs.map((code) => {
    const meta = getRetailerLanguageMeta(code);
    const hreflang = `${meta.hreflang}-${country.iso2}`;
    return {
      hreflang,
      href: `${origin}${buildCountryRetailerPath(country.slug, code)}`,
    };
  });
  links.push({ hreflang: 'x-default', href: `${origin}/retailer` });
  return links;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export type SupportedDomain = 'devsparksoft.com.bd' | 'dslink.cyou';

export interface DomainSeoConfig {
  domain: SupportedDomain;
  origin: string;
  brandName: string;
  legalName: string;
  title: string;
  description: string;
  keywords: string;
  h1En: string;
  h1Bn: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogSiteName: string;
  locale: string;
  alternateLocale: string;
  themeColor: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  address: string;
  gscVerificationToken: string;
  jsonLd: Record<string, any>[];
}

export const GSC_VERIFICATION_CODE = 'google2d34e96e89254a29';
export const OFFICIAL_FAVICON_LOGO_URL = OFFICIAL_FAVICON_32;
export const OFFICIAL_HEADER_LOGO_URL = OFFICIAL_BRAND_LOGO_JPG;

export const DOMAIN_SEO_CONFIGS: Record<SupportedDomain, DomainSeoConfig> = {
  'devsparksoft.com.bd': {
    domain: 'devsparksoft.com.bd',
    origin: 'https://devsparksoft.com.bd',
    brandName: 'DEV SPARK SOFT LIMITED',
    legalName: 'DEV SPARK SOFT LIMITED',
    title: 'DEV SPARK SOFT LIMITED | DEVSPARK LINK & DSLINK — Starlink Kits, Enterprise Software & Telecom Bangladesh',
    description:
      'DEV SPARK SOFT LIMITED (devsparksoft.com.bd · Trade License DNCC/037306 · USA Alaska Entity #10237739) — Official operator of DEVSPARK LINK & DSLINK. Starlink Mini Global (BDT 21,500), Starlink Standard 4X Global (BDT 41,500), Starlink Standard 4X Bangladesh (BDT 25,000), and Starlink Standard 4X Rental (BDT 3,000 one-time activation fee).',
    keywords:
      'DEV SPARK SOFT LIMITED, DSLINK, DEVSPARK LINK, devsparksoft.com.bd, dslink.cyou, Starlink Bangladesh, Starlink Standard 4X Global Roam Unlimited, Starlink Mini Global, Starlink Rental Kit Bangladesh, Global Starlink Delivery, Enterprise Software Development Dhaka, RED POLICY ALERT Starlink, DNCC/037306, Alaska Entity 10237739',
    h1En: 'DEV SPARK SOFT LIMITED — Enterprise Software, Starlink Hardware & Telecom Infrastructure',
    h1Bn: 'ডেভ স্পার্ক সফট লিমিটেড (DEV SPARK SOFT LIMITED) — স্টারলিংক কিট, সফটওয়্যার ও টেলিকম সলিউশন',
    ogTitle: 'DEV SPARK SOFT LIMITED | DEVSPARK LINK & DSLINK Bangladesh',
    ogDescription:
      'Starlink Mini Global (BDT 21,500), Starlink Standard 4X Global (BDT 41,500), Starlink Standard 4X Bangladesh (BDT 25,000), and Starlink Standard 4X Rental (BDT 3,000 one-time activation fee) by DEV SPARK SOFT LIMITED.',
    ogImage: '/assets/catalog/starlink-standard-4x-bd-residential.webp',
    ogSiteName: 'DEV SPARK SOFT LIMITED — DEVSPARK LINK',
    locale: 'en_US',
    alternateLocale: 'bn_BD',
    themeColor: '#000000',
    phone: '+880 1326-370218',
    whatsappNumber: '+8801326370218',
    email: 'info@devsparksoft.com.bd',
    address: 'House 14, Road 7, Gulshan-1, Dhaka 1212, Bangladesh',
    gscVerificationToken: GSC_VERIFICATION_CODE,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        '@id': 'https://devsparksoft.com.bd/#organization',
        name: 'DEV SPARK SOFT LIMITED',
        legalName: 'DEV SPARK SOFT LIMITED',
        alternateName: ['DEVSPARK LINK', 'DSLINK'],
        url: 'https://devsparksoft.com.bd/',
        logo: OFFICIAL_FAVICON_LOGO_URL,
        image: OFFICIAL_FAVICON_LOGO_URL,
        taxID: 'DNCC/037306',
        identifier: [
          { '@type': 'PropertyValue', name: 'Bangladesh Trade License', value: 'DNCC/037306' },
          { '@type': 'PropertyValue', name: 'USA Registration', value: 'Alaska Entity #10237739' },
        ],
        description:
          'DEV SPARK SOFT LIMITED (operator of DEVSPARK LINK & DSLINK · Trade License DNCC/037306 · USA Alaska Entity #10237739) provides SpaceX Starlink hardware kits, transparent rental plans, enterprise software engineering, FinTech payment gateways, and telecom solutions in Bangladesh.',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'House 14, Road 7, Gulshan-1',
          addressLocality: 'Dhaka',
          postalCode: '1212',
          addressCountry: 'BD',
        },
        contactPoint: [
          {
            '@type': 'ContactPoint',
            telephone: '+880-1326-370218',
            email: 'info@devsparksoft.com.bd',
            contactType: 'customer support',
            areaServed: ['BD', 'IN', 'IR', 'JO', 'YE', 'IL', 'RU', 'UA', 'GB', 'MM', 'US'],
            availableLanguage: ['Bengali', 'Arabic', 'Chinese', 'Burmese', 'English'],
          },
          {
            '@type': 'ContactPoint',
            telephone: '+880-1326-370218',
            email: 'sales@devsparksoft.com.bd',
            contactType: 'sales',
            areaServed: ['BD', 'IN', 'IR', 'JO', 'YE', 'IL', 'RU', 'UA', 'GB', 'MM', 'US'],
            availableLanguage: ['Bengali', 'Arabic', 'Chinese', 'Burmese', 'English'],
          },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        '@id': 'https://devsparksoft.com.bd/#website',
        url: 'https://devsparksoft.com.bd/',
        name: 'DEV SPARK SOFT LIMITED — DEVSPARK LINK & DSLINK',
        publisher: {
          '@id': 'https://devsparksoft.com.bd/#organization',
        },
        inLanguage: ['bn-BD', 'my-MM', 'en-US'],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ProfessionalService',
        '@id': 'https://devsparksoft.com.bd/#service',
        name: 'DEV SPARK SOFT LIMITED — DEVSPARK LINK & DSLINK',
        url: 'https://devsparksoft.com.bd/',
        image: OFFICIAL_FAVICON_LOGO_URL,
        telephone: '+880-1326-370218',
        priceRange: '৳৳৳',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'House 14, Road 7, Gulshan-1',
          addressLocality: 'Dhaka',
          postalCode: '1212',
          addressCountry: 'BD',
        },
        areaServed: [
          { '@type': 'Country', name: 'Bangladesh' },
          { '@type': 'Country', name: 'India' },
          { '@type': 'Country', name: 'Iran' },
          { '@type': 'Country', name: 'Jordan' },
          { '@type': 'Country', name: 'Yemen' },
          { '@type': 'Country', name: 'Israel' },
          { '@type': 'Country', name: 'Russia' },
          { '@type': 'Country', name: 'Ukraine' },
          { '@type': 'Country', name: 'United Kingdom' },
          { '@type': 'Country', name: 'Myanmar' },
          { '@type': 'Country', name: 'United States' },
        ],
      },
    ],
  },
  'dslink.cyou': {
    domain: 'dslink.cyou',
    origin: 'https://dslink.cyou',
    brandName: 'DSLINK — DEVSPARK LINK',
    legalName: 'DEV SPARK SOFT LIMITED (DSLINK)',
    title: 'DSLINK (DEVSPARK LINK) — DEV SPARK SOFT LIMITED | Official Starlink Kit Sales & Satellite Internet BD',
    description:
      'Global Delivery Available — Worldwide Starlink Kit Shipping from DSLINK (DEV SPARK SOFT LIMITED). Starlink Mini Global (BDT 21,500), Starlink Standard 4X Global (BDT 41,500), Starlink Standard 4X Bangladesh (BDT 25,000), and Starlink Standard 4X Rental (BDT 3,000 one-time activation fee). Monthly Starlink subscription fees are separate.',
    keywords:
      'DSLINK, DEVSPARK LINK, DEV SPARK SOFT LIMITED, dslink.cyou, devsparksoft.com.bd, Starlink Bangladesh, Starlink Standard 4X Global Roam Unlimited, Starlink Mini Global, Starlink Rental Kit Bangladesh, Global Starlink Delivery, Satellite Internet Bangladesh, Buy Starlink Kit Dhaka',
    h1En: 'SpaceX Starlink Satellite Kits, Pricing & Global Delivery — DSLink',
    h1Bn: 'বাংলাদেশসহ বিশ্বব্যাপী Starlink Kit ডেলিভারি, সাশ্রয়ী প্রাইসিং ও টেকনিক্যাল সাপোর্ট',
    ogTitle: 'DSLINK (DEVSPARK LINK) — DEV SPARK SOFT LIMITED | Official Starlink Standard 4X & Mini Kit',
    ogDescription:
      'Order Starlink Mini Global (BDT 21,500), Starlink Standard 4X Global (BDT 41,500), Starlink Standard 4X Bangladesh (BDT 25,000), or Starlink Standard 4X Rental (BDT 3,000 one-time activation fee) from DSLINK / DEVSPARK LINK.',
    ogImage: '/assets/catalog/starlink-standard-4x-bd-residential.webp',
    ogSiteName: 'DSLINK — DEVSPARK LINK (DEV SPARK SOFT LIMITED)',
    locale: 'en_US',
    alternateLocale: 'bn_BD',
    themeColor: '#000000',
    phone: '+880 1326-370218',
    whatsappNumber: '+8801326370218',
    email: 'support@dslink.cyou',
    address: 'Level 4, Gulshan Avenue, Dhaka 1212, Bangladesh',
    gscVerificationToken: GSC_VERIFICATION_CODE,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        '@id': 'https://dslink.cyou/#organization',
        name: 'DSLINK — DEVSPARK LINK (DEV SPARK SOFT LIMITED)',
        legalName: 'DEV SPARK SOFT LIMITED',
        alternateName: ['DSLINK', 'DEVSPARK LINK', 'DEV SPARK SOFT LIMITED'],
        url: 'https://dslink.cyou/',
        logo: OFFICIAL_FAVICON_LOGO_URL,
        image: OFFICIAL_FAVICON_LOGO_URL,
        description:
          'Dedicated Starlink hardware distribution, satellite broadband plans, rooftop alignment, and enterprise internet solutions across all 64 districts of Bangladesh by DSLINK / DEVSPARK LINK (DEV SPARK SOFT LIMITED).',
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+880-1326-370218',
          contactType: 'sales',
          areaServed: ['BD', 'IN', 'IR', 'JO', 'YE', 'IL', 'RU', 'UA', 'GB', 'MM', 'US'],
          availableLanguage: ['Bengali', 'Arabic', 'Chinese', 'Burmese', 'English'],
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        '@id': 'https://dslink.cyou/#website',
        url: 'https://dslink.cyou/',
        name: 'DSLINK (DEVSPARK LINK) — DEV SPARK SOFT LIMITED',
        publisher: {
          '@id': 'https://dslink.cyou/#organization',
        },
        inLanguage: ['en', 'bn', 'my', 'zh-Hans'],
      },
    ],
  },
};

function absoluteAssetUrl(origin: string, pathOrUrl: string): string {
  if (!pathOrUrl) return `${origin}/assets/catalog/starlink-standard-4x-bd-residential.webp`;
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) return pathOrUrl;
  return `${origin}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

function buildOfferSchema(
  origin: string,
  productId: string,
  offerUrlPath: string,
  sellerName: string
): Record<string, any> | null {
  const prod = DEFAULT_CENTRAL_PRODUCTS[productId];
  if (!prod || prod.retired || !prod.active) return null;
  const availability =
    prod.active && prod.stock > 0
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock';
  return {
    '@type': 'Offer',
    name: prod.name,
    url: `${origin}${offerUrlPath}`,
    priceCurrency: 'BDT',
    price: String(prod.price),
    itemCondition: 'https://schema.org/NewCondition',
    availability,
    seller: {
      '@type': 'Organization',
      name: sellerName,
    },
  };
}

/**
 * Generates accurate Product / Offer and Rental Service structured data directly
 * from the server catalog (DEFAULT_CENTRAL_PRODUCTS).
 * - Never includes unverified aggregateRating or review counts
 * - Never publishes crossed-out reference prices as Offer price
 * - Keeps Starlink Standard 4X Rental modeled as a Service (distinct from hardware purchase Product)
 */
export function buildCatalogSchemasForRoute(
  domain: SupportedDomain,
  normalizedBasePath: string,
  locale: PublishedSeoLanguage
): Record<string, any>[] {
  const config = DOMAIN_SEO_CONFIGS[domain];
  const origin = config.origin;
  const sellerName = config.legalName;

  const stdBd = DEFAULT_CENTRAL_PRODUCTS['starlink-standard-4x-bd-residential'];
  const stdGlobal = DEFAULT_CENTRAL_PRODUCTS['starlink-standard-4x'];
  const miniGlobal = DEFAULT_CENTRAL_PRODUCTS['starlink-mini-kit'];
  const rental = DEFAULT_CENTRAL_PRODUCTS['starlink-rental-kit'];

  const stdPath = buildLocalePath('/kits/starlink-standard-4x', locale);
  const stdBdPath = buildLocalePath('/kits/starlink-standard-4x-bd-residential', locale);
  const miniPath = buildLocalePath('/kits/starlink-mini-kit', locale);
  const rentalPath = buildLocalePath('/rental', locale);

  const buildStandard4xProduct = () => ({
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${origin}/kits/starlink-standard-4x#product`,
    name: stdGlobal.name,
    category: stdGlobal.variantLabel || 'Global Roaming — Roam Unlimited',
    image: [
      absoluteAssetUrl(origin, stdGlobal.image),
      absoluteAssetUrl(origin, stdBd.image),
    ],
    description: `${stdGlobal.description} Starlink Standard 4X Bangladesh is also available at BDT ${stdBd.price.toLocaleString('en-US')}.`,
    sku: 'DSL-SL-STD4X',
    brand: { '@type': 'Brand', name: 'Starlink' },
    offers: [
      buildOfferSchema(origin, 'starlink-standard-4x', stdPath, sellerName),
      buildOfferSchema(origin, 'starlink-standard-4x-bd-residential', stdBdPath, sellerName),
    ].filter(Boolean),
  });

  const buildMiniProduct = () => ({
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${origin}/kits/starlink-mini-kit#product`,
    name: miniGlobal.name,
    category: miniGlobal.variantLabel || 'Global Roaming',
    image: [
      absoluteAssetUrl(origin, miniGlobal.image),
    ],
    description: miniGlobal.description,
    sku: 'DSL-SL-MINI-GLB',
    brand: { '@type': 'Brand', name: 'Starlink' },
    offers: [
      buildOfferSchema(origin, 'starlink-mini-kit', miniPath, sellerName),
    ].filter(Boolean),
  });

  const buildRentalService = () => ({
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${origin}/rental#service`,
    name: rental.name,
    serviceType: 'Starlink Hardware Equipment Rental',
    image: absoluteAssetUrl(origin, rental.image),
    description: rental.description,
    areaServed: { '@type': 'Country', name: 'Bangladesh' },
    provider: {
      '@type': 'Organization',
      name: sellerName,
      url: `${origin}/`,
    },
    offers: {
      '@type': 'Offer',
      name: 'Starlink Standard 4X Rental (One-time activation fee; Monthly Plan Choice Required)',
      url: `${origin}${rentalPath}`,
      priceCurrency: 'BDT',
      price: String(rental.price),
      availability:
        rental.active && rental.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      description: RENTAL_TERMS_SUMMARY.en.join(' · '),
    },
  });

  if (
    normalizedBasePath === '/kits/starlink-standard-4x' ||
    normalizedBasePath === '/products/starlink-standard-4x' ||
    normalizedBasePath === '/kits/starlink-standard-4x-bd-residential' ||
    normalizedBasePath === '/products/starlink-standard-4x-bd-residential'
  ) {
    return [buildStandard4xProduct()];
  }
  if (
    normalizedBasePath === '/kits/starlink-mini-kit' ||
    normalizedBasePath === '/products/starlink-mini-kit'
  ) {
    return [buildMiniProduct()];
  }
  if (
    normalizedBasePath === '/rental' ||
    normalizedBasePath === '/rental-plan' ||
    normalizedBasePath === '/rent'
  ) {
    return [buildRentalService()];
  }
  if (
    normalizedBasePath === '/' ||
    normalizedBasePath === '/kits' ||
    normalizedBasePath === '/products'
  ) {
    return [buildStandard4xProduct(), buildMiniProduct(), buildRentalService()];
  }
  return [];
}

export const PRIMARY_CANONICAL_DOMAIN: SupportedDomain = 'devsparksoft.com.bd';
export const PRIMARY_CANONICAL_ORIGIN = 'https://devsparksoft.com.bd';

/**
 * Resolves the canonical DSLink domain.
 * All public DSLink hostnames (devsparksoft.com.bd, www.devsparksoft.com.bd, dslink.cyou, www.dslink.cyou)
 * unify onto the single primary domain https://devsparksoft.com.bd.
 */
export function resolveDomainFromRequest(
  hostnameInput?: string | null,
  pathnameInput?: string | null,
  queryDomainInput?: string | null
): SupportedDomain {
  const queryDomain = (queryDomainInput || '').toLowerCase().trim();
  if (queryDomain === 'devsparksoft.com.bd' || queryDomain === 'devsparksoft') {
    return PRIMARY_CANONICAL_DOMAIN;
  }

  const pathname = (pathnameInput || '').toLowerCase().trim();
  if (pathname === '/devsparksoft' || pathname.startsWith('/devsparksoft/')) {
    return PRIMARY_CANONICAL_DOMAIN;
  }

  const host = (hostnameInput || '').toLowerCase().split(',')[0].split(':')[0].trim();
  if (
    host === 'devsparksoft.com.bd' ||
    host === 'www.devsparksoft.com.bd' ||
    host.endsWith('.devsparksoft.com.bd') ||
    host === 'dslink.cyou' ||
    host === 'www.dslink.cyou' ||
    host.endsWith('.dslink.cyou')
  ) {
    return PRIMARY_CANONICAL_DOMAIN;
  }

  // Default to primary canonical domain everywhere (including preview/local environments)
  return PRIMARY_CANONICAL_DOMAIN;
}

export function isPreviewEnvironment(hostnameInput?: string | null): boolean {
  const host = (hostnameInput || '').toLowerCase().split(':')[0].trim();
  return (
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.run.app') ||
    host.endsWith('.vercel.app')
  );
}

export function normalizeCanonicalPath(pathname: string): string {
  if (!pathname || pathname === '/' || pathname === '/devsparksoft' || pathname === '/dslink') {
    return '/';
  }
  const clean = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return clean.startsWith('/') ? clean : `/${clean}`;
}

export function getCanonicalUrl(_domain: SupportedDomain, pathname: string = '/'): string {
  const normalizedPath = normalizeCanonicalPath(pathname);
  return `${PRIMARY_CANONICAL_ORIGIN}${normalizedPath}`;
}

export function generateRobotsTxt(_domain: SupportedDomain = PRIMARY_CANONICAL_DOMAIN): string {
  const origin = PRIMARY_CANONICAL_ORIGIN;
  const sharedDirectives = [
    'Allow: /',
    'Allow: /bn',
    'Allow: /my',
    'Allow: /zh-hans',
    'Allow: /retailer',
    'Allow: /BD',
    'Allow: /USA',
    'Allow: /assets/',
    'Allow: /wifibill',
    'Disallow: /hugli',
    'Disallow: /hugli/',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /account',
    'Disallow: /account/',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /track',
    'Disallow: /retailer/portal',
    'Disallow: /retailer/portal/',
    'Disallow: /retailer/login',
    'Disallow: /retailer/login/',
    'Disallow: /retailer/set-password',
    'Disallow: /retailer/set-password/',
    'Disallow: /invoice',
    'Disallow: /invoice/',
    'Disallow: /invoices',
    'Disallow: /invoices/',
    'Disallow: /pay',
    'Disallow: /pay/',
    'Disallow: /wifibill/dashboard',
    'Disallow: /wifibill/routers',
    'Disallow: /wifibill/customers',
    'Disallow: /wifibill/vouchers',
    'Disallow: /wifibill/packages',
    'Disallow: /wifibill/payments',
    'Disallow: /wifibill/settings',
    'Disallow: /wifibill/covers',
    'Disallow: /wifibill/announcements',
    'Disallow: /wifibill/builder',
    'Disallow: /wifibill/admin',
    'Disallow: /wifibill/portal/',
  ];

  // Note: Googlebot reads ONLY its own group when present, so mirror the exact same directives.
  // Legacy /resell and /reseller are intentionally crawlable so Googlebot follows their 301 to /retailer.
  return [
    'User-agent: *',
    ...sharedDirectives,
    '',
    'User-agent: Googlebot',
    ...sharedDirectives,
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

export interface SitemapBaseEntry {
  path: string;
  priority: string;
  changefreq: string;
  images?: { loc: string; title: string; caption?: string }[];
}

/**
 * Public, canonical, indexable base pages included in the XML sitemap.
 * Private pages, account dashboards, admin routes, /resell, /reseller, and retailer portal routes are excluded.
 */
export function getIndexableSitemapBasePages(domain: SupportedDomain): SitemapBaseEntry[] {
  const std4xGlobalImg = PRODUCT_MEDIA_REGISTRY['starlink-standard-4x'].primaryPhoto!;
  const std4xBdImg = PRODUCT_MEDIA_REGISTRY['starlink-standard-4x-bd-residential'].primaryPhoto!;
  const miniGlobalImg = PRODUCT_MEDIA_REGISTRY['starlink-mini-kit'].primaryPhoto!;
  const rentalImg = PRODUCT_MEDIA_REGISTRY['starlink-rental-kit'].primaryPhoto!;

  const catalogEntries: SitemapBaseEntry[] = [
    {
      path: '/',
      priority: '1.0',
      changefreq: 'daily',
      images: [
        { loc: miniGlobalImg.fallbackSrc, title: 'Starlink Mini Global' },
        { loc: std4xGlobalImg.fallbackSrc, title: 'Starlink Standard 4X Global' },
        { loc: std4xBdImg.fallbackSrc, title: 'Starlink Standard 4X Bangladesh' },
        { loc: rentalImg.fallbackSrc, title: 'Starlink Standard 4X Rental' },
      ],
    },
    {
      path: '/kits',
      priority: '0.95',
      changefreq: 'daily',
      images: [
        { loc: miniGlobalImg.fallbackSrc, title: 'Starlink Mini Global' },
        { loc: std4xGlobalImg.fallbackSrc, title: 'Starlink Standard 4X Global' },
        { loc: std4xBdImg.fallbackSrc, title: 'Starlink Standard 4X Bangladesh' },
      ],
    },
    {
      path: '/kits/starlink-standard-4x',
      priority: '0.95',
      changefreq: 'weekly',
      images: [
        { loc: std4xGlobalImg.fallbackSrc, title: 'Starlink Standard 4X Global', caption: std4xGlobalImg.alt.en },
        { loc: std4xBdImg.fallbackSrc, title: 'Starlink Standard 4X Bangladesh', caption: std4xBdImg.alt.en },
      ],
    },
    {
      path: '/kits/starlink-mini-kit',
      priority: '0.95',
      changefreq: 'weekly',
      images: [
        { loc: miniGlobalImg.fallbackSrc, title: 'Starlink Mini Global', caption: miniGlobalImg.alt.en },
      ],
    },
    {
      path: '/rental',
      priority: '0.95',
      changefreq: 'weekly',
      images: [
        { loc: rentalImg.fallbackSrc, title: 'Starlink Standard 4X Rental Bangladesh', caption: rentalImg.alt.en },
      ],
    },
  ];

  if (domain === 'devsparksoft.com.bd') {
    return [
      ...catalogEntries,
      { path: '/top-up-starlink', priority: '0.92', changefreq: 'weekly' },
      { path: '/starlink-bangladesh', priority: '0.9', changefreq: 'weekly' },
      { path: '/starlink-india', priority: '0.88', changefreq: 'weekly' },
      { path: '/starlink-iran', priority: '0.82', changefreq: 'weekly' },
      { path: '/starlink-jordan', priority: '0.85', changefreq: 'weekly' },
      { path: '/starlink-yemen', priority: '0.82', changefreq: 'weekly' },
      { path: '/starlink-israel', priority: '0.85', changefreq: 'weekly' },
      { path: '/starlink-russia', priority: '0.82', changefreq: 'weekly' },
      { path: '/starlink-ukraine', priority: '0.86', changefreq: 'weekly' },
      { path: '/starlink-uk', priority: '0.88', changefreq: 'weekly' },
      { path: '/starlink-myanmar', priority: '0.9', changefreq: 'weekly' },
      { path: '/worldwide-delivery', priority: '0.9', changefreq: 'weekly' },
      { path: '/roaming-packages', priority: '0.85', changefreq: 'weekly' },
      { path: '/warranty', priority: '0.85', changefreq: 'weekly' },
      { path: '/money-back', priority: '0.85', changefreq: 'weekly' },
      { path: '/Legal', priority: '0.85', changefreq: 'weekly' },
      ...LEGAL_POLICIES.map((p) => ({ path: p.path, priority: '0.75', changefreq: 'monthly' })),
      { path: '/rental-policy', priority: '0.85', changefreq: 'weekly' },
      { path: '/red-policy-alert', priority: '0.85', changefreq: 'weekly' },
      { path: '/price-syndicate-alert', priority: '0.85', changefreq: 'weekly' },
      { path: '/services', priority: '0.85', changefreq: 'weekly' },
      { path: '/wifibill', priority: '0.96', changefreq: 'daily' },
      { path: '/privacy', priority: '0.6', changefreq: 'monthly' },
    ];
  }

  return [
    ...catalogEntries,
    { path: '/top-up-starlink', priority: '0.92', changefreq: 'weekly' },
    { path: '/packages', priority: '0.9', changefreq: 'weekly' },
    { path: '/starlink-bangladesh', priority: '0.9', changefreq: 'weekly' },
    { path: '/starlink-india', priority: '0.88', changefreq: 'weekly' },
    { path: '/starlink-iran', priority: '0.82', changefreq: 'weekly' },
    { path: '/starlink-jordan', priority: '0.85', changefreq: 'weekly' },
    { path: '/starlink-yemen', priority: '0.82', changefreq: 'weekly' },
    { path: '/starlink-israel', priority: '0.85', changefreq: 'weekly' },
    { path: '/starlink-russia', priority: '0.82', changefreq: 'weekly' },
    { path: '/starlink-ukraine', priority: '0.86', changefreq: 'weekly' },
    { path: '/starlink-uk', priority: '0.88', changefreq: 'weekly' },
    { path: '/starlink-myanmar', priority: '0.9', changefreq: 'weekly' },
    { path: '/worldwide-delivery', priority: '0.9', changefreq: 'weekly' },
    { path: '/roaming-packages', priority: '0.85', changefreq: 'weekly' },
    { path: '/warranty', priority: '0.85', changefreq: 'weekly' },
    { path: '/money-back', priority: '0.85', changefreq: 'weekly' },
    { path: '/Legal', priority: '0.85', changefreq: 'weekly' },
    ...LEGAL_POLICIES.map((p) => ({ path: p.path, priority: '0.75', changefreq: 'monthly' })),
    { path: '/rental-policy', priority: '0.85', changefreq: 'weekly' },
    { path: '/red-policy-alert', priority: '0.85', changefreq: 'weekly' },
    { path: '/price-syndicate-alert', priority: '0.85', changefreq: 'weekly' },
    { path: '/offers', priority: '0.8', changefreq: 'weekly' },
    { path: '/image-gallery', priority: '0.75', changefreq: 'weekly' },
    { path: '/blog', priority: '0.8', changefreq: 'weekly' },
    { path: '/partnerships', priority: '0.75', changefreq: 'monthly' },
    { path: '/support', priority: '0.8', changefreq: 'weekly' },
    { path: '/faq', priority: '0.8', changefreq: 'weekly' },
    { path: '/privacy', priority: '0.6', changefreq: 'monthly' },
  ];
}

export function generateSitemapXml(_domain: SupportedDomain = PRIMARY_CANONICAL_DOMAIN): string {
  const lastmod = '2026-12-28';
  const defaultOrigin = PRIMARY_CANONICAL_ORIGIN;
  const retailerOrigin = PRIMARY_CANONICAL_ORIGIN;
  const basePages = getIndexableSitemapBasePages(PRIMARY_CANONICAL_DOMAIN);

  const urlEntries: string[] = [];
  const seenLocs = new Set<string>();

  // 1. Storefront & Product Catalog Pages (with XML Image Sitemap entries for approved catalog photos)
  for (const page of basePages) {
    const alternates = buildHreflangLinks(defaultOrigin, page.path)
      .map(
        (a) =>
          `    <xhtml:link rel="alternate" hreflang="${escapeHtmlAttr(a.hreflang)}" href="${escapeHtmlAttr(a.href)}" />`
      )
      .join('\n');

    const imageNodes = (page.images || [])
      .map(
        (img) => `    <image:image>
      <image:loc>${escapeHtmlAttr(absoluteAssetUrl(defaultOrigin, img.loc))}</image:loc>
      <image:title>${escapeHtmlAttr(img.title)}</image:title>${
        img.caption ? `\n      <image:caption>${escapeHtmlAttr(img.caption)}</image:caption>` : ''
      }
    </image:image>`
      )
      .join('\n');

    for (const loc of PUBLISHED_SEO_LOCALES) {
      const localizedPath = buildLocalePath(page.path, loc.code);
      const locUrl = `${defaultOrigin}${localizedPath}`;
      if (seenLocs.has(locUrl)) continue;
      seenLocs.add(locUrl);
      urlEntries.push(`  <url>
    <loc>${escapeHtmlAttr(locUrl)}</loc>
${alternates}${imageNodes ? `\n${imageNodes}` : ''}
    <lastmod>${lastmod}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`);
    }
  }

  // 2. Worldwide Retailer Directory (/retailer)
  const retailerDirUrl = `${retailerOrigin}/retailer`;
  if (!seenLocs.has(retailerDirUrl)) {
    seenLocs.add(retailerDirUrl);
    urlEntries.push(`  <url>
    <loc>${retailerDirUrl}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${retailerDirUrl}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${retailerDirUrl}" />
    <image:image>
      <image:loc>${retailerOrigin}/assets/catalog/starlink-standard-4x-bd-residential.webp</image:loc>
      <image:title>DSLink Worldwide Starlink Retailer &amp; Dropshipping Program</image:title>
    </image:image>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.95</priority>
  </url>`);
  }

  // 3. All 249 ISO Country Retailer Pages & Published Language Variants (reciprocal hreflang + x-default)
  for (const country of ISO_COUNTRIES) {
    const hreflangLinks = buildCountryRetailerHreflang(retailerOrigin, country)
      .map(
        (a) =>
          `    <xhtml:link rel="alternate" hreflang="${escapeHtmlAttr(a.hreflang)}" href="${escapeHtmlAttr(a.href)}" />`
      )
      .join('\n');

    for (const lang of country.supportedLangs) {
      const path = buildCountryRetailerPath(country.slug, lang);
      const countryLocUrl = `${retailerOrigin}${path}`;
      if (seenLocs.has(countryLocUrl)) continue;
      seenLocs.add(countryLocUrl);
      const priority =
        country.iso2 === 'BD' || country.iso2 === 'US'
          ? '0.95'
          : country.fulfillmentStatus === 'live_local' || country.fulfillmentStatus === 'live_dhl'
          ? '0.85'
          : '0.7';
      urlEntries.push(`  <url>
    <loc>${escapeHtmlAttr(countryLocUrl)}</loc>
${hreflangLinks}
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${priority}</priority>
  </url>`);
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlEntries.join('\n')}
</urlset>
`;
}

/**
 * Generates server-rendered semantic HTML for crawlers and initial paint so search engines
 * receive indexable translated page content for every published locale URL.
 */
export function generateServerRenderedBodyHtml(
  domain: SupportedDomain,
  pathname: string = '/',
  localeOverride?: PublishedSeoLanguage,
  visitorCountryCode?: string | null,
  isNotFound?: boolean
): string {
  const parsed = parseLocalePath(pathname);
  const locale: PublishedSeoLanguage = localeOverride || parsed.locale;
  const normalizedPath = parsed.basePath.toLowerCase();
  const seo = getLocalizedRouteSeo(domain, pathname, locale);
  const heroCopy = getHeroGeoCopy(locale, visitorCountryCode);
  const locLink = (p: string) => escapeHtmlAttr(buildLocalePath(p, locale));

  const languageNavLinks = seo.noindex
    ? ''
    : PUBLISHED_SEO_LOCALES.map((loc) => {
        const href = escapeHtmlAttr(buildLocalePath(parsed.basePath, loc.code));
        return `<a href="${href}" hreflang="${loc.hreflang}" class="underline underline-offset-4">${escapeHtmlAttr(loc.label)}</a>`;
      }).join(' · ');

  const socialFooterHtml = `<footer class="pt-6 border-t border-white/10 text-xs text-slate-300 flex flex-wrap gap-4">
    <a href="https://www.facebook.com/share/1AM85YcqNL/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer">Facebook</a>
    <a href="https://www.instagram.com/dslinkbd?evlk=MXRiYzMzdndqeHNzNg%3D%3D&amp;utm_source=qr" target="_blank" rel="noopener noreferrer">Instagram</a>
    <a href="https://t.me/profwht" target="_blank" rel="noopener noreferrer">Telegram (@profwht)</a>
  </footer>`;

  if (isNotFound || !isKnownSiteRoute(pathname)) {
    return `
      <main id="main-content" class="min-h-screen bg-[#04070c] text-slate-100 px-6 py-16 max-w-3xl mx-auto space-y-6">
        <p class="text-xs font-mono uppercase tracking-wider text-cyan-300">DEVSPARK LINK (DSLINK) · HTTP 404</p>
        <h1 class="text-3xl font-bold text-white">Page Not Found (404)</h1>
        <p class="text-slate-300">${escapeHtmlAttr(seo.description)}</p>
        <nav aria-label="Recovery links" class="flex flex-wrap gap-3">
          <a href="${locLink('/')}" class="inline-flex items-center px-5 py-3 rounded-lg bg-cyan-400 text-[#04131a] font-bold">Back to Homepage</a>
          <a href="${locLink('/kits')}" class="inline-flex items-center px-5 py-3 rounded-lg border border-slate-600 text-white font-semibold">Browse Starlink Kits</a>
        </nav>
        ${socialFooterHtml}
      </main>
    `.trim();
  }

  if (
    normalizedPath === '/resell' ||
    normalizedPath === '/resell/authorized-retailer' ||
    normalizedPath === '/resell/business-partnership'
  ) {
    const isRetailer = normalizedPath === '/resell/authorized-retailer';
    const isPartner = normalizedPath === '/resell/business-partnership';
    const h1Text = isRetailer
      ? locale === 'bn'
        ? 'Starlink অথরাইজড রিটেইলার ইনকোয়ারি ও আবেদন'
        : locale === 'my'
        ? 'Starlink တရားဝင် လက်လီရောင်းချသူ စုံစမ်းမေးမြန်းခြင်း'
        : locale === 'zh-CN'
        ? 'Starlink 授权零售商咨询与申请'
        : 'Starlink Authorized Retailer Inquiry'
      : isPartner
      ? locale === 'bn'
        ? 'বাংলাদেশে Starlink বিজনেস পার্টনারশিপ ও বাল্ক ডিস্ট্রিবিউশন'
        : locale === 'my'
        ? 'ဘင်္ဂလားဒေ့ရှ်နှင့် နိုင်ငံတကာ Starlink စီးပွားရေး မိတ်ဖက်အစီအစဉ်'
        : locale === 'zh-CN'
        ? '孟加拉国及国际市场 Starlink 商业合作与批量分销'
        : 'Starlink Business Partnership in Bangladesh'
      : locale === 'bn'
      ? 'বাংলাদেশে Starlink রিসেলার আবেদন — ১৫% হার্ডওয়্যার ডিসকাউন্ট'
      : locale === 'my'
      ? 'ဘင်္ဂလားဒေ့ရှ် Starlink Reseller လျှောက်လွှာ — 15% လျှော့စျေး'
      : locale === 'zh-CN'
      ? '孟加拉国 Starlink 经销商申请 — 享 15% 硬件折扣'
      : 'Starlink Reseller Application in Bangladesh';

    const primaryBtnLabel = isRetailer
      ? 'Submit a Retailer Inquiry'
      : isPartner
      ? 'Submit a Partnership Inquiry'
      : 'Apply as a DSLink Reseller';

    const portalType = isRetailer
      ? 'authorized_retailer'
      : isPartner
      ? 'business_partnership'
      : 'reseller';

    const bodyParagraph = isRetailer
      ? 'Submit a Starlink authorized retailer application inquiry through DSLink. Note: DSLink receives the inquiry and coordinates hardware retail supply, while Starlink grants official Starlink authorization. Official badges or authorization claims are displayed only when DSLink has documented permission.'
      : isPartner
      ? 'Submit a Starlink business partnership inquiry for bulk Starlink hardware orders, regional distribution, and international shipping partnerships across Bangladesh, Myanmar, South & Southeast Asia, the Middle East, Europe, the USA, and global DHL/FedEx markets.'
      : 'Apply for Starlink reseller status with DSLink. Approved resellers receive a 15% discount on Starlink kits and accessories (paying 85% of public price), fixed subscription fees, custom customer selling prices, reseller-branded shipping labels & packing slips, and NPSB/bKash/Nagad/Rocket profit withdrawals after confirmed delivery and payment.';

    return `
      <div class="min-h-screen bg-white text-slate-900 px-6 py-10 max-w-5xl mx-auto space-y-6">
        <nav aria-label="Breadcrumb" class="text-xs text-slate-600">
          <a href="${locLink('/')}">Home</a> /
          <a href="${locLink('/retailer')}">Retailer</a>
          ${isRetailer ? ' / <span>Authorized Retailer</span>' : isPartner ? ' / <span>Business Partnership</span>' : ''}
        </nav>
        <h1 class="text-3xl font-bold text-slate-900">${escapeHtmlAttr(h1Text)}</h1>
        <p class="text-base text-slate-700">${escapeHtmlAttr(bodyParagraph)}</p>
        <div>
          <a href="/retailer/portal?type=${portalType}" class="inline-block px-5 py-3 rounded-xl bg-emerald-600 text-white font-semibold">${escapeHtmlAttr(primaryBtnLabel)}</a>
        </div>
        <nav aria-label="Application Hub Cross-Links" class="text-sm space-x-4">
          <a href="${locLink('/retailer#retailer-apply-form')}">Starlink Reseller Application</a> ·
          <a href="${locLink('/retailer?inquiry=authorized-retailer#retailer-apply-form')}">Authorized Retailer Inquiry</a> ·
          <a href="${locLink('/retailer?inquiry=business-partnership#retailer-apply-form')}">Business Partnership Inquiry</a>
        </nav>
        <nav aria-label="Language switcher">${languageNavLinks}</nav>
        ${socialFooterHtml}
      </div>
    `.trim();
  }

  if (normalizedPath === '/legal') {
    const categoriesHtml = LEGAL_DIRECTORY_CATEGORIES.map((cat) => {
      const catTitle =
        locale === 'bn' ? cat.titleBn : locale === 'my' ? cat.titleMy : cat.titleEn;
      const itemsHtml = cat.items
        .map((item) => {
          const itemTitle =
            locale === 'bn' ? item.titleBn : locale === 'my' ? item.titleMy : item.titleEn;
          const itemHref = item.localizeHref ? locLink(item.href) : item.href;
          return `<li><a href="${escapeHtmlAttr(itemHref)}">${escapeHtmlAttr(itemTitle)}</a></li>`;
        })
        .join('\n');
      return `<section id="${escapeHtmlAttr(cat.id)}"><h2>${escapeHtmlAttr(catTitle)}</h2><ul>${itemsHtml}</ul></section>`;
    }).join('\n');
    return `
      <div class="min-h-screen bg-[#04070c] text-slate-100 px-6 py-12 max-w-5xl mx-auto space-y-6">
        <p class="text-xs font-mono text-cyan-300">DEV SPARK SOFT LIMITED · DEVSPARK LINK</p>
        <h1 class="text-3xl font-bold text-white">${escapeHtmlAttr(locale === 'bn' ? 'আইনগত তথ্য ও নীতিমালা' : 'Legal & Policies')}</h1>
        <p>${escapeHtmlAttr(seo.description)}</p>
        ${categoriesHtml}
        <nav aria-label="Language switcher">${languageNavLinks}</nav>
        ${socialFooterHtml}
      </div>
    `.trim();
  }

  if (normalizedPath.startsWith('/legal/')) {
    const slug = normalizedPath.slice('/legal/'.length);
    const policy = resolveLegalPolicyBySlug(slug);
    if (policy) {
      const title =
        locale === 'bn' ? policy.titleBn : locale === 'my' ? policy.titleMy : policy.titleEn;
      const intro =
        locale === 'bn' ? policy.introBn : locale === 'my' ? policy.introMy : policy.introEn;
      const sectionsHtml = policy.sections
        .map((s) => {
          const heading =
            locale === 'bn' ? s.headingBn : locale === 'my' ? s.headingMy : s.headingEn;
          const bullets =
            locale === 'bn'
              ? s.bulletsBn || s.bulletsEn
              : locale === 'my'
              ? s.bulletsMy || s.bulletsEn
              : s.bulletsEn;
          return `<section><h2>${escapeHtmlAttr(heading)}</h2>${
            bullets ? `<ul>${bullets.map((b) => `<li>${escapeHtmlAttr(b)}</li>`).join('')}</ul>` : ''
          }</section>`;
        })
        .join('\n');
      return `
        <div class="min-h-screen bg-[#04070c] text-slate-100 px-6 py-12 max-w-4xl mx-auto space-y-6">
          <p class="text-xs font-mono text-cyan-300">DEV SPARK SOFT LIMITED · DEVSPARK LINK</p>
          <h1 class="text-3xl font-bold text-white">${escapeHtmlAttr(title)}</h1>
          <p>${escapeHtmlAttr(intro)}</p>
          ${sectionsHtml}
          <p><a href="${locLink('/Legal')}">${escapeHtmlAttr(locale === 'bn' ? 'আইনগত তথ্য ও নীতিমালায় ফিরুন' : 'Back to Legal & Policies')}</a></p>
          <nav aria-label="Language switcher">${languageNavLinks}</nav>
          ${socialFooterHtml}
        </div>
      `.trim();
    }
  }

  if (normalizedPath === '/faq') {
    const faqEntries = getLocalizedFaqEntries([...GENERAL_FAQ_ITEMS, ...RENTAL_FAQ_ITEMS], locale);
    const combinedFaqHtml = faqEntries
      .map(
        (item) =>
          `<div class="py-3 border-b border-white/10"><dt class="font-semibold text-white">${escapeHtmlAttr(item.question)}</dt><dd class="text-sm text-neutral-300 mt-1">${escapeHtmlAttr(item.answer)}</dd></div>`
      )
      .join('\n');
    return `
      <div class="min-h-screen bg-black text-neutral-100 px-6 py-12 max-w-4xl mx-auto space-y-6">
        <p class="text-xs font-mono text-white">DEVSPARK LINK · FAQ</p>
        <h1 class="text-3xl font-bold text-white">${escapeHtmlAttr(seo.title)}</h1>
        <p>${escapeHtmlAttr(seo.description)}</p>
        <dl>${combinedFaqHtml}</dl>
        <nav aria-label="Language switcher">${languageNavLinks}</nav>
        ${socialFooterHtml}
      </div>
    `.trim();
  }

  if (normalizedPath === '/kits' || normalizedPath === '/products') {
    const cardsHtml = CORE_FEATURED_VARIANT_IDS.map((id) => {
      const p = DEFAULT_CENTRAL_PRODUCTS[id];
      const href = locLink(p.detailUrl || `/kits/${p.id}`);
      return `<article class="p-4 border border-white/15 rounded-lg space-y-2">
        <img src="${escapeHtmlAttr(p.image)}" alt="${escapeHtmlAttr(p.imageAlt || p.name)}" width="400" height="300" />
        <p class="text-xs font-mono uppercase text-cyan-300">${escapeHtmlAttr(p.variantLabel || '')}</p>
        <h2><a href="${href}">${escapeHtmlAttr(p.name)}</a></h2>
        <p>${formatBdt(p.price)} BDT${p.referencePrice ? ` (Reference price: ${formatBdt(p.referencePrice)})` : ''}</p>
        <p>${escapeHtmlAttr(p.description)}</p>
      </article>`;
    }).join('\n');
    return `
      <div class="min-h-screen bg-black text-neutral-100 px-6 py-12 max-w-5xl mx-auto space-y-6">
        <p class="text-xs font-mono text-neutral-400">DEVSPARK LINK (DSLINK) · STARLINK KITS IN BANGLADESH</p>
        <h1 class="text-3xl font-bold text-white">Starlink Kits in Bangladesh — Standard 4X, Starlink Mini &amp; Rental</h1>
        <p>${escapeHtmlAttr(seo.description)}</p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">${cardsHtml}</div>
        <p class="text-xs text-neutral-400">${escapeHtmlAttr(GLOBAL_DELIVERY_COPY.disclaimerEn)}</p>
        <nav aria-label="Language switcher">${languageNavLinks}</nav>
        ${socialFooterHtml}
      </div>
    `.trim();
  }

  if (
    normalizedPath === '/kits/starlink-mini-bd-residential' ||
    normalizedPath === '/products/starlink-mini-bd-residential' ||
    normalizedPath === '/kits/starlink-standard-v5' ||
    normalizedPath === '/products/starlink-standard-v5' ||
    normalizedPath === '/kits/standard-v5' ||
    normalizedPath === '/products/standard-v5'
  ) {
    const isV5 = normalizedPath.includes('v5');
    return `
      <div class="min-h-screen bg-[#04070c] text-slate-100 px-6 py-12 max-w-3xl mx-auto space-y-6">
        <p class="text-xs font-mono text-amber-300">DEVSPARK LINK (DSLINK) · OFFER UNAVAILABLE</p>
        <h1 class="text-3xl font-bold text-white">${isV5 ? 'Starlink Standard V5 — Offer Unavailable' : 'Starlink Mini Bangladesh Residential (৳9,500) — Offer Unavailable'}</h1>
        <p class="text-slate-300">${isV5 ? 'Starlink Standard V5 has been retired from the DSLink catalog and is no longer available for new purchase or rental orders.' : 'The ৳9,500 Bangladesh-only Starlink Mini offer has been retired and is no longer available for new orders. Starlink Mini Global (৳21,500) remains available in our active catalog.'}</p>
        <p><a href="${locLink('/kits')}" class="inline-block px-5 py-3 rounded-lg bg-cyan-400 text-[#04131a] font-bold">Back to Active Starlink Kits</a></p>
        ${socialFooterHtml}
      </div>
    `.trim();
  }

  if (
    normalizedPath === '/kits/starlink-standard-4x' ||
    normalizedPath === '/products/starlink-standard-4x' ||
    normalizedPath === '/kits/starlink-standard-4x-bd-residential' ||
    normalizedPath === '/products/starlink-standard-4x-bd-residential'
  ) {
    const bd = DEFAULT_CENTRAL_PRODUCTS['starlink-standard-4x-bd-residential'];
    const gl = DEFAULT_CENTRAL_PRODUCTS['starlink-standard-4x'];
    return `
      <div class="min-h-screen bg-black text-neutral-100 px-6 py-12 max-w-4xl mx-auto space-y-6">
        <p class="text-xs font-mono text-neutral-400">DEVSPARK LINK (DSLINK) · GLOBAL ROAMING &amp; BANGLADESH ONLY</p>
        <h1 class="text-3xl font-bold text-white">Starlink Standard 4X Global (BDT 41,500) &amp; Starlink Standard 4X Bangladesh (BDT 26,000)</h1>
        <p>${escapeHtmlAttr(seo.description)}</p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <article class="p-4 border border-white/15 rounded-lg space-y-2">
            <img src="${escapeHtmlAttr(gl.image)}" alt="${escapeHtmlAttr(gl.imageAlt || gl.name)}" width="800" height="800" />
            <p class="text-xs font-mono uppercase">${escapeHtmlAttr(gl.variantLabel || 'Global Roaming — Roam Unlimited')}</p>
            <h2>${escapeHtmlAttr(gl.name)}</h2>
            <p>${formatBdt(gl.price)} BDT (Reference price: ${formatBdt(gl.referencePrice || 48000)})</p>
            <p>${escapeHtmlAttr(gl.description)}</p>
          </article>
          <article class="p-4 border border-white/15 rounded-lg space-y-2">
            <img src="${escapeHtmlAttr(bd.image)}" alt="${escapeHtmlAttr(bd.imageAlt || bd.name)}" width="800" height="800" />
            <p class="text-xs font-mono uppercase">${escapeHtmlAttr(bd.variantLabel || 'Bangladesh Only')}</p>
            <h2>${escapeHtmlAttr(bd.name)}</h2>
            <p>${formatBdt(bd.price)} BDT (Reference price: ${formatBdt(bd.referencePrice || 48000)})</p>
            <p>${escapeHtmlAttr(bd.description)}</p>
          </article>
        </div>
        <p><a href="${locLink('/rental')}">Looking for Starlink Standard 4X Rental (BDT 3,000 one-time activation fee)? View Rental Offer</a></p>
        <p class="text-xs text-slate-300">${escapeHtmlAttr(GLOBAL_DELIVERY_COPY.disclaimerEn)}</p>
        <nav aria-label="Language switcher">${languageNavLinks}</nav>
        ${socialFooterHtml}
      </div>
    `.trim();
  }

  if (normalizedPath === '/wifibill') {
    return `
      <div class="min-h-screen bg-[#04070c] text-slate-100 px-6 py-12 max-w-5xl mx-auto space-y-6">
        <p class="text-xs font-mono text-sky-400">DSLINK WIFI BILLING · DEVELOPED BY DEVSPARK SOFT</p>
        <h1 class="text-3xl font-bold text-white">DSLink WiFi Billing — MikroTik &amp; OpenWrt Hotspot Billing SaaS</h1>
        <p class="text-slate-300">Automated multi-tenant MikroTik RouterOS &amp; OpenWrt hotspot billing platform in Bangladesh with QR voucher PDF cards, bKash/Nagad/Rocket/Upay/Bank &amp; DSLink Pay verification, and first 3 months free trial.</p>
        <div class="flex flex-wrap gap-3">
          <a href="/wifibill/register" class="inline-block px-5 py-3 rounded-lg bg-sky-600 text-white font-bold">Start 3-Month Free Trial</a>
          <a href="/wifibill/login" class="inline-block px-5 py-3 rounded-lg border border-slate-600 text-white font-semibold">Merchant Login</a>
        </div>
        ${socialFooterHtml}
      </div>
    `.trim();
  }

  if (
    normalizedPath === '/kits/starlink-mini-kit' ||
    normalizedPath === '/products/starlink-mini-kit'
  ) {
    const gl = DEFAULT_CENTRAL_PRODUCTS['starlink-mini-kit'];
    return `
      <div class="min-h-screen bg-[#04070c] text-slate-100 px-6 py-12 max-w-4xl mx-auto space-y-6">
        <p class="text-xs font-mono text-cyan-300">DEVSPARK LINK (DSLINK) · STARLINK MINI GLOBAL</p>
        <h1 class="text-3xl font-bold text-white">Starlink Mini Global — Global Roaming (BDT 21,500)</h1>
        <p>${escapeHtmlAttr(seo.description)}</p>
        <article class="p-4 border border-white/15 rounded-lg space-y-2">
          <img src="${escapeHtmlAttr(gl.image)}" alt="${escapeHtmlAttr(gl.imageAlt || gl.name)}" width="800" height="800" />
          <p class="text-xs font-mono uppercase text-cyan-300">${escapeHtmlAttr(gl.variantLabel || 'Global Roaming')}</p>
          <h2>${escapeHtmlAttr(gl.name)}</h2>
          <p>${formatBdt(gl.price)} BDT (Reference price: ${formatBdt(gl.referencePrice || 26500)})</p>
          <p>${escapeHtmlAttr(gl.description)}</p>
        </article>
        <p class="text-xs text-slate-300">${escapeHtmlAttr(GLOBAL_DELIVERY_COPY.disclaimerEn)}</p>
        <nav aria-label="Language switcher">${languageNavLinks}</nav>
        ${socialFooterHtml}
      </div>
    `.trim();
  }

  if (
    normalizedPath === '/rental' ||
    normalizedPath === '/rental-plan' ||
    normalizedPath === '/rent'
  ) {
    const rental = DEFAULT_CENTRAL_PRODUCTS['starlink-rental-kit'];
    const termsHtml = RENTAL_TERMS_SUMMARY.en
      .map((term) => `<li>${escapeHtmlAttr(term)}</li>`)
      .join('');
    return `
      <div class="min-h-screen bg-[#04070c] text-slate-100 px-6 py-12 max-w-4xl mx-auto space-y-6">
        <p class="text-xs font-mono text-cyan-300">DEVSPARK LINK (DSLINK) · STARLINK RENTAL IN BANGLADESH</p>
        <h1 class="text-3xl font-bold text-white">Starlink Standard 4X Rental in Bangladesh — BDT 3,000 One-Time Fee</h1>
        <img src="${escapeHtmlAttr(rental.image)}" alt="${escapeHtmlAttr(rental.imageAlt || rental.name)}" width="800" height="800" />
        <p>${escapeHtmlAttr(rental.description)}</p>
        <ul>${termsHtml}</ul>
        <p><a href="${locLink('/kits')}">Compare Starlink Standard 4X &amp; Starlink Mini Purchase Kits</a></p>
        <nav aria-label="Language switcher">${languageNavLinks}</nav>
        ${socialFooterHtml}
      </div>
    `.trim();
  }

  if (normalizedPath === '/top-up-starlink') {
    const activePackages = createDefaultBillingPackages().filter((pkg) => pkg.active);
    const defaultPkg = activePackages[0];
    const defaultDiscount = defaultPkg ? Math.round(defaultPkg.monthlyFee * 0.1) : 420;
    const defaultPayable = defaultPkg ? defaultPkg.monthlyFee - defaultDiscount : 3780;
    const packageListHtml = activePackages
      .map((pkg) => {
        const eligible = pkg.id !== 'pkg-global-priority';
        const discounted = eligible ? Math.round(pkg.monthlyFee * 0.9) : pkg.monthlyFee;
        return `<article class="p-4 border border-white/15 rounded-lg space-y-1">
          <h3 class="text-lg font-semibold text-white">${escapeHtmlAttr(pkg.name)}</h3>
          <p class="text-sm text-neutral-300">${escapeHtmlAttr(pkg.dataAllowance || pkg.notes || '')}</p>
          <p class="text-sm font-mono text-white">${eligible ? `${formatBdt(discounted)} BDT (10% off from ${formatBdt(pkg.monthlyFee)} BDT)` : `${formatBdt(pkg.monthlyFee)} BDT`}</p>
        </article>`;
      })
      .join('\n');
    const faqListHtml = TOP_UP_FAQ_ITEMS.map(
      (item) =>
        `<div class="py-3 border-b border-white/10"><dt class="font-semibold text-white">${escapeHtmlAttr(item.questionBn)}</dt><dd class="text-sm text-neutral-300 mt-1">${escapeHtmlAttr(item.answerBn)}</dd></div>`
    ).join('\n');

    return `
      <div class="min-h-screen bg-[#06090f] text-neutral-100">
        <section class="w-full border-b border-slate-800/80 bg-[#05080f]">
          <div class="relative mx-auto w-full max-w-6xl overflow-hidden bg-[#05080f]">
            <picture>
              <source type="image/webp" srcset="${escapeHtmlAttr(TOP_UP_STARLINK_HERO_WEBP_SRCSET)}" sizes="(max-width: 1152px) 100vw, 1152px" />
              <img src="${escapeHtmlAttr(TOP_UP_STARLINK_HERO_JPG)}" alt="DSLink Starlink টপ-আপ ১০% ছাড় — Residential Lite, Residential, Roam Unlimited ও Global Priority প্যাকেজ" width="1672" height="941" loading="eager" fetchpriority="high" decoding="async" style="width:100%;height:auto;aspect-ratio:1672/941;display:block;" />
            </picture>
          </div>
          <div class="bg-gradient-to-b from-[#05080f] via-[#060a12] to-[#070b13] px-6 pt-4 pb-8">
            <div class="max-w-5xl mx-auto space-y-3">
              <h1 class="text-3xl font-bold text-white">Starlink টপ-আপ ও বিল পেমেন্ট</h1>
              <p class="text-base text-neutral-200">প্যাকেজ বেছে আপনার পছন্দের মাধ্যমে পেমেন্ট করুন।</p>
              <div class="flex flex-col sm:flex-row gap-3 pt-1">
                <a href="#packages" class="inline-block px-5 py-2.5 bg-cyan-400 text-slate-950 font-bold rounded text-center">প্যাকেজ ও মূল্য দেখুন</a>
                <a href="#support-chat" class="inline-block px-5 py-2.5 border border-white/25 text-white rounded text-center">চ্যাটে সাহায্য নিন</a>
              </div>
            </div>
          </div>
        </section>
        <div class="px-6 py-8 max-w-5xl mx-auto space-y-8">
          <section class="space-y-4">
            <ul class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm text-neutral-200">
              <li class="p-3 border border-white/15 rounded-lg">DSLink বা অন্য যেকোনো জায়গা থেকে কেনা যোগ্য কিটে প্রযোজ্য</li>
              <li class="p-3 border border-white/15 rounded-lg">Starlink পাসওয়ার্ড কখনোই চাওয়া হয় না</li>
              <li class="p-3 border border-white/15 rounded-lg">এককালীন টপ-আপ অথবা মাসিক ২৯ তারিখের ইনভয়েস</li>
            </ul>
            <div class="p-5 border border-white/15 rounded-xl space-y-2">
              <h2 class="text-lg font-bold text-white">তাৎক্ষণিক মূল্য হিসাব</h2>
              <p class="text-sm text-neutral-300">${escapeHtmlAttr(defaultPkg?.name || 'Bangladesh Residential — Standard')}: মূল মূল্য ${formatBdt(defaultPkg?.monthlyFee || 4200)} · ১০% ছাড় -${formatBdt(defaultDiscount)} · সর্বমোট প্রদেয় <strong>${formatBdt(defaultPayable)}</strong></p>
            </div>
          </section>
          <section id="packages" class="space-y-4">
            <h2 class="text-2xl font-semibold text-white">যোগ্য Starlink প্যাকেজ ও মূল্য তালিকা</h2>
            <p class="text-sm text-neutral-300">উপলব্ধ পেমেন্ট মাধ্যম: বিকাশ, নগদ, উপায়, রকেট, ব্যাংক ট্রান্সফার ও কার্ড</p>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">${packageListHtml}</div>
          </section>
          <section class="space-y-3">
            <h2 class="text-xl font-semibold text-white">DSLink Pay — অনুমোদিত পেমেন্ট মাধ্যম</h2>
            <p class="text-sm text-neutral-300">bKash (বিকাশ), Nagad (নগদ), Upay (উপায়), Rocket (রকেট), Bank Transfer (ব্যাংক ট্রান্সফার) এবং Card (কার্ড — কনফিগার থাকলে)।</p>
          </section>
          <section class="space-y-3">
            <h2 class="text-xl font-semibold text-white">সাধারণ প্রশ্নোত্তর (FAQ)</h2>
            <dl>${faqListHtml}</dl>
          </section>
          <nav aria-label="Language switcher">${languageNavLinks}</nav>
          ${socialFooterHtml}
        </div>
      </div>
    `.trim();
  }

  if (normalizedPath !== '/' && normalizedPath !== '/devsparksoft' && normalizedPath !== '/dslink') {
    return `
      <div class="min-h-screen bg-black text-neutral-100 px-6 py-12 max-w-4xl mx-auto space-y-6">
        <p class="text-xs font-mono text-neutral-400">DEVSPARK LINK (DSLINK) · DEV SPARK SOFT LIMITED</p>
        <h1 class="text-3xl font-bold text-white">${escapeHtmlAttr(seo.title)}</h1>
        <p>${escapeHtmlAttr(seo.description)}</p>
        <p>${escapeHtmlAttr(heroCopy.serviceLine)}</p>
        <p>${escapeHtmlAttr(heroCopy.worldwideNote)}</p>
        <nav aria-label="Primary links">
          <a href="${locLink('/')}">Home</a> ·
          <a href="${locLink('/kits')}">Starlink Kits</a> ·
          <a href="${locLink('/rental')}">Starlink Rental Kit</a> ·
          <a href="${locLink('/retailer')}">Retailer &amp; Partner</a> ·
          <a href="${locLink('/worldwide-delivery')}">Worldwide Delivery</a> ·
          <a href="${locLink('/Legal')}">${escapeHtmlAttr(heroCopy.legalLabel)}</a> ·
          <a href="${locLink('/support')}">${escapeHtmlAttr(heroCopy.supportLabel)}</a>
        </nav>
        <nav aria-label="International destinations">
          <a href="${locLink('/starlink-bangladesh')}">Bangladesh</a> ·
          <a href="${locLink('/starlink-india')}">India</a> ·
          <a href="${locLink('/starlink-iran')}">Iran</a> ·
          <a href="${locLink('/starlink-jordan')}">Jordan</a> ·
          <a href="${locLink('/starlink-yemen')}">Yemen</a> ·
          <a href="${locLink('/starlink-israel')}">Israel</a> ·
          <a href="${locLink('/starlink-russia')}">Russia</a> ·
          <a href="${locLink('/starlink-ukraine')}">Ukraine</a> ·
          <a href="${locLink('/starlink-uk')}">United Kingdom</a>
        </nav>
        <nav aria-label="Language switcher">${languageNavLinks}</nav>
        ${socialFooterHtml}
      </div>
    `.trim();
  }

  // Homepage semantic initial HTML (dark-styled fallback matching React storefront across both PC & Mobile viewports)
  const homeOfferCardsHtml = CORE_FEATURED_VARIANT_IDS.map((id) => {
    const p = DEFAULT_CENTRAL_PRODUCTS[id];
    const href = locLink(p.detailUrl || `/kits/${p.id}`);
    return `<a href="${href}" class="ds-ssr-card p-3 sm:p-4 border border-slate-800 bg-[#0b0f17] rounded-xl block">
      <div class="ds-ssr-img-wrap">
        <img src="${escapeHtmlAttr(p.image)}" alt="${escapeHtmlAttr(p.name)}" width="320" height="320" class="ds-ssr-img" />
      </div>
      <h2 class="ds-ssr-card-title">${escapeHtmlAttr(p.name)}</h2>
      <p class="ds-ssr-card-price">${formatBdt(p.price)}${p.category === 'rental' ? ' One-Time Fee' : ''}</p>
    </a>`;
  }).join('\n');

  return `
    <div class="ds-ssr-shell min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip">
      <style>
        .ds-ssr-shell,.ds-ssr-shell *{box-sizing:border-box;}
        .ds-ssr-shell{min-height:100dvh;background:#04070c;color:#f8fafc;font-family:'Plus Jakarta Sans','Hind Siliguri',system-ui,sans-serif;overflow-x:hidden;}
        .ds-ssr-header{max-width:1240px;width:100%;margin:0 auto;padding:12px 24px;border-bottom:1px solid rgba(148,163,184,0.2);display:flex;align-items:center;justify-content:space-between;gap:12px;background:rgba(4,7,12,0.95);}
        .ds-ssr-brand{color:#ffffff;font-weight:800;font-size:1.05rem;text-decoration:none;white-space:nowrap;}
        .ds-ssr-nav{display:flex;align-items:center;gap:20px;font-size:0.875rem;}
        .ds-ssr-nav a{color:#cbd5e1;text-decoration:none;white-space:nowrap;}
        .ds-ssr-main{max-width:1240px;width:100%;margin:0 auto;padding:28px 24px;}
        .ds-ssr-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:8px;margin-bottom:16px;}
        .ds-ssr-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;}
        .ds-ssr-card{background:#0b0f17;border:1px solid rgba(148,163,184,0.22);border-radius:12px;padding:14px;display:flex;flex-direction:column;color:#f8fafc;text-decoration:none;min-width:0;overflow:hidden;}
        .ds-ssr-img-wrap{width:100%;aspect-ratio:1/1;border-radius:8px;background:#04070c;overflow:hidden;margin-bottom:10px;display:flex;align-items:center;justify-content:center;}
        .ds-ssr-img{width:100%;height:100%;object-fit:contain;display:block;font-size:11px;color:#94a3b8;}
        .ds-ssr-card-title{font-size:0.9rem;font-weight:700;margin:0 0 6px;color:#f8fafc;line-height:1.3;overflow-wrap:break-word;}
        .ds-ssr-card-price{font-size:0.95rem;font-weight:700;margin:auto 0 0;color:#22d3ee;}
        @media (max-width:767px){
          .ds-ssr-header{padding:10px 12px;}
          .ds-ssr-nav{display:none;}
          .ds-ssr-main{padding:16px 12px;}
          .ds-ssr-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}
          .ds-ssr-card{padding:10px;border-radius:10px;}
          .ds-ssr-card-title{font-size:0.8rem;}
          .ds-ssr-card-price{font-size:0.85rem;}
        }
      </style>
      <header class="ds-ssr-header sticky top-0 z-50 border-b border-slate-800 bg-[#04070c]/95 backdrop-blur">
        <a href="${locLink('/')}" class="ds-ssr-brand">DEVSPARK LINK</a>
        <nav class="ds-ssr-nav" aria-label="Main Navigation">
          <a href="${locLink('/kits')}">Starlink Kits</a>
          <a href="${locLink('/rental')}">Rental</a>
          <a href="${locLink('/roaming-packages')}">Roaming</a>
          <a href="${locLink('/worldwide-delivery')}">Delivery</a>
          <a href="${locLink('/warranty')}">Warranty</a>
        </nav>
      </header>
      <main class="ds-ssr-main flex-1">
        <section aria-labelledby="home-products-heading">
          <div class="ds-ssr-head">
            <div>
              <h1 id="home-products-heading" style="font-size:1.35rem;font-weight:700;color:#ffffff;margin:0 0 4px;">Starlink Kits</h1>
              <p style="font-size:0.85rem;color:#94a3b8;margin:0;">One-time hardware prices below. Monthly Starlink subscription fees are billed separately.</p>
            </div>
            <a href="${locLink('/kits')}" style="color:#22d3ee;font-size:0.85rem;font-weight:600;text-decoration:none;">All kits &amp; accessories →</a>
          </div>
          <div class="ds-ssr-grid">
            ${homeOfferCardsHtml}
          </div>
        </section>
      </main>
    </div>
  `.trim();
}

export interface ServerVisitorCountry {
  countryCode: string | null;
  source: string;
}

function buildOfficialFaviconTags(isRetailerApp = false): string {
  const v = isRetailerApp ? RETAILER_PWA_VERSION : OFFICIAL_FAVICON_VERSION;
  const manifestHref = isRetailerApp
    ? `/retailer-manifest.json?v=${v}`
    : `/manifest.json?v=${v}`;
  const appleIconHref = isRetailerApp ? RETAILER_APPLE_TOUCH_ICON : `/apple-touch-icon.png?v=${v}`;
  const icon192 = isRetailerApp ? `/assets/pwa/retailer-icon-192.png?v=${v}` : `/favicon-192x192.png?v=${v}`;
  const icon512 = isRetailerApp ? `/assets/pwa/retailer-icon-512.png?v=${v}` : `/favicon-512x512.png?v=${v}`;
  return `<!-- Official DSLink Favicon & App Icons -->
    <link rel="manifest" href="${manifestHref}" />
    <link rel="icon" type="image/x-icon" href="/favicon.ico?v=${v}" />
    <link rel="shortcut icon" href="/favicon.ico?v=${v}" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=${v}" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=${v}" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png?v=${v}" />
    <link rel="apple-touch-icon" sizes="180x180" href="${appleIconHref}" />
    <link rel="icon" type="image/png" sizes="192x192" href="${icon192}" />
    <link rel="icon" type="image/png" sizes="512x512" href="${icon512}" />`;
}

function buildPublicRetailerSsrHtml(
  country: IsoCountryRecord | null,
  lang: string,
  origin: string
): {
  title: string;
  description: string;
  canonicalUrl: string;
  htmlLang: string;
  dir: 'ltr' | 'rtl';
  hreflangLinks: { hreflang: string; href: string }[];
  bodyHtml: string;
  jsonLd: Record<string, any>[];
} {
  const langMeta = getRetailerLanguageMeta(lang);
  const pack = getRetailerTranslations(lang);
  const hero = country
    ? formatRetailerHero(pack, country.iso2, country.name)
    : {
        title: 'DSLink Worldwide Starlink Retailer & Dropshipping Program (249 Countries)',
        subtitle:
          'Sell genuine Starlink kits globally with zero inventory. Select your country below to view local fulfillment, shipping, commission rules, and apply free.',
      };
  const seoTitle = country
    ? `${hero.title} | DSLink (${country.name})`
    : 'DSLink Worldwide Starlink Retailer & Dropshipping Directory (249 Countries) | DEVSPARK LINK';
  const seoDescription = hero.subtitle;
  const canonicalPath = country ? buildCountryRetailerPath(country.slug, lang) : '/retailer';
  const canonicalUrl = `${origin}${canonicalPath}`;
  const hreflangLinks = country
    ? buildCountryRetailerHreflang(origin, country)
    : [{ hreflang: 'x-default', href: `${origin}/retailer` }];

  const languageNavHtml = country
    ? country.supportedLangs
        .map((code) => {
          const m = getRetailerLanguageMeta(code);
          const href = buildCountryRetailerPath(country.slug, code);
          return `<a href="${escapeHtmlAttr(href)}" hreflang="${escapeHtmlAttr(m.hreflang)}" style="color:#67e8f9;text-decoration:underline;margin-right:12px;">${escapeHtmlAttr(m.nativeLabel)}</a>`;
        })
        .join('')
    : '';

  const directoryCountries = country ? ISO_COUNTRIES.slice(0, 36) : ISO_COUNTRIES;
  const directoryLinksHtml = directoryCountries
    .map(
      (c) =>
        `<a href="${escapeHtmlAttr(buildCountryRetailerPath(c.slug, c.defaultLang))}" style="color:#cbd5e1;text-decoration:none;border:1px solid rgba(148,163,184,0.2);padding:4px 10px;border-radius:6px;font-size:12px;">${escapeHtmlAttr(c.name)} (${escapeHtmlAttr(c.slug)})</a>`
    )
    .join(' ');

  const kitsHtml = CORE_FEATURED_VARIANT_IDS.map((id) => {
    const p = DEFAULT_CENTRAL_PRODUCTS[id];
    if (!p) return '';
    return `<article style="background:#0b1220;border:1px solid rgba(148,163,184,0.2);border-radius:12px;padding:14px;">
      <img src="${escapeHtmlAttr(p.image)}" alt="${escapeHtmlAttr(p.imageAlt || p.name)}" width="400" height="400" style="width:100%;aspect-ratio:1/1;object-fit:contain;background:#ffffff;border-radius:8px;margin-bottom:10px;" />
      <h3 style="margin:0 0 6px;font-size:15px;color:#ffffff;">${escapeHtmlAttr(p.name)}</h3>
      <p style="margin:0;color:#22d3ee;font-weight:700;">${formatBdt(p.price)}</p>
    </article>`;
  }).join('');

  const whatsappText = encodeURIComponent(
    pack.whatsappPrefillTemplate.replace('{country}', country ? country.name : 'Worldwide')
  );

  const bodyHtml = `<div dir="${langMeta.dir}" style="min-height:100vh;background:#04070c;color:#f8fafc;font-family:'Plus Jakarta Sans','Hind Siliguri',system-ui,sans-serif;">
    <header style="max-width:1200px;margin:0 auto;padding:16px 24px;border-bottom:1px solid rgba(148,163,184,0.2);display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
      <a href="/" style="display:inline-flex;align-items:center;gap:10px;text-decoration:none;">
        <img src="${OFFICIAL_BRAND_LOGO_JPG}" alt="DEVSPARK LINK (DSLink)" width="160" height="38" style="height:36px;width:auto;border-radius:6px;" />
      </a>
      <nav aria-label="Retailer navigation" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;font-size:13px;">
        <a href="/retailer" style="color:#cbd5e1;text-decoration:none;">${escapeHtmlAttr(pack.navWorldwideDirectory)}</a>
        ${languageNavHtml}
        <a href="/retailer/portal" style="background:#22d3ee;color:#04131a;font-weight:700;padding:8px 14px;border-radius:8px;text-decoration:none;">${escapeHtmlAttr(pack.navRetailerLogin)}</a>
      </nav>
    </header>
    <main style="max-width:1200px;margin:0 auto;padding:36px 24px;">
      <p style="color:#22d3ee;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;margin:0 0 8px;">${escapeHtmlAttr(country ? `${country.name} (${country.iso2}) · ${country.region}` : 'Worldwide Starlink Retailer Program · 249 Countries')}</p>
      <h1 style="font-size:2rem;line-height:1.25;font-weight:800;margin:0 0 14px;color:#ffffff;">${escapeHtmlAttr(hero.title)}</h1>
      <p style="font-size:1rem;line-height:1.65;color:#cbd5e1;max-width:48rem;margin:0 0 22px;">${escapeHtmlAttr(hero.subtitle)}</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:32px;">
        <a href="#retailer-apply-form" style="background:#22d3ee;color:#04131a;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;">${escapeHtmlAttr(pack.ctaApplyNow)}</a>
        <a href="https://wa.me/8801326370218?text=${whatsappText}" target="_blank" rel="noopener noreferrer" style="border:1px solid rgba(34,211,238,0.4);color:#67e8f9;font-weight:600;padding:12px 20px;border-radius:10px;text-decoration:none;">${escapeHtmlAttr(pack.ctaWhatsapp)}</a>
      </div>
      <section style="margin-bottom:32px;">
        <h2 style="font-size:1.35rem;font-weight:700;margin:0 0 14px;color:#ffffff;">${escapeHtmlAttr(pack.eligibleProductsTitle)}</h2>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;">${kitsHtml}</div>
      </section>
      <section style="margin-bottom:32px;">
        <h2 style="font-size:1.25rem;font-weight:700;margin:0 0 12px;color:#ffffff;">${escapeHtmlAttr(pack.navWorldwideDirectory)}</h2>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">${directoryLinksHtml}</div>
      </section>
    </main>
  </div>`;

  const jsonLd: Record<string, any>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: seoTitle,
      description: seoDescription,
      url: canonicalUrl,
      inLanguage: langMeta.hreflang,
      publisher: {
        '@type': 'Organization',
        name: 'DEV SPARK SOFT LIMITED',
        alternateName: ['DEVSPARK LINK', 'DSLink'],
        url: origin,
        logo: `${origin}${OFFICIAL_BRAND_LOGO_JPG}`,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: country
        ? [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Retailer Program', item: `${origin}/retailer` },
            { '@type': 'ListItem', position: 3, name: country.name, item: canonicalUrl },
          ]
        : [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Retailer Program', item: canonicalUrl },
          ],
    },
  ];

  return {
    title: seoTitle,
    description: seoDescription,
    canonicalUrl,
    htmlLang: langMeta.hreflang,
    dir: langMeta.dir,
    hreflangLinks,
    bodyHtml,
    jsonLd,
  };
}

/**
 * Injects locale-URL-driven SEO <head> tags and server-rendered <body> markup.
 * SEO metadata (title, description, canonical, hreflang, OG) is strictly determined
 * by the URL and NEVER changes based on visitor IP country.
 */
export function buildDomainHtmlDocument(
  baseHtml: string,
  domain: SupportedDomain,
  pathname: string = '/',
  visitorCountry?: ServerVisitorCountry,
  options?: { isNotFound?: boolean }
): string {
  const config = DOMAIN_SEO_CONFIGS[domain];
  const safeVisitorCountry: ServerVisitorCountry = {
    countryCode: normalizeValidIsoCountry(visitorCountry?.countryCode || null),
    source: visitorCountry?.source || 'unavailable',
  };

  // Dedicated SSR + SEO path for /retailer and all 249 ISO country / language pages
  const retailerMatch = !options?.isNotFound ? parsePublicRetailerRoute(pathname) : null;
  if (retailerMatch) {
    const retailerOrigin = 'https://devsparksoft.com.bd';
    const rSsr = buildPublicRetailerSsrHtml(
      retailerMatch.country || null,
      retailerMatch.lang || retailerMatch.country?.defaultLang || 'en',
      retailerOrigin
    );
    const ogImageUrl = `${retailerOrigin}/assets/catalog/starlink-standard-4x-bd-residential.webp`;
    const hreflangTags = rSsr.hreflangLinks
      .map(
        (link) =>
          `<link rel="alternate" hreflang="${escapeHtmlAttr(link.hreflang)}" href="${escapeHtmlAttr(link.href)}" />`
      )
      .join('\n    ');
    const jsonLdScripts = rSsr.jsonLd
      .map(
        (schema) =>
          `<script type="application/ld+json" data-domain-seo="true">\n${JSON.stringify(schema, null, 2)}\n</script>`
      )
      .join('\n    ');
    const safeTitle = escapeHtmlAttr(rSsr.title);
    const safeDescription = escapeHtmlAttr(rSsr.description);
    const safeCanonical = escapeHtmlAttr(rSsr.canonicalUrl);

    const retailerHeadBlock = `<!-- DSLink Country Retailer SEO (${rSsr.htmlLang} · ${retailerMatch.country?.slug || 'WORLDWIDE'}) -->
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDescription}" />
    <meta http-equiv="content-language" content="${escapeHtmlAttr(rSsr.htmlLang)}" />
    <meta name="author" content="DEVSPARK LINK BY DEV SPARK SOFT LIMITED (DNCC/037306)" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
    <meta name="googlebot" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
    <meta name="google-site-verification" content="${config.gscVerificationToken}" />
    <meta name="theme-color" content="#04070c" />
    <meta name="application-name" content="DSLink Retailer" />
    <meta name="apple-mobile-web-app-title" content="DSLink Retailer" />
    <link rel="canonical" href="${safeCanonical}" />
    ${hreflangTags}

    ${buildOfficialFaviconTags(true)}

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="DEVSPARK LINK — DEV SPARK SOFT LIMITED" />
    <meta property="og:url" content="${safeCanonical}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDescription}" />
    <meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />
    <meta property="og:image:secure_url" content="${escapeHtmlAttr(ogImageUrl)}" />
    <meta property="og:image:type" content="image/webp" />
    <meta property="og:image:width" content="1254" />
    <meta property="og:image:height" content="1254" />
    <meta property="og:image:alt" content="${safeTitle}" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${safeCanonical}" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDescription}" />
    <meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />
    <meta name="twitter:image:alt" content="${safeTitle}" />

    ${jsonLdScripts}`;

    let html = baseHtml;
    html = html.replace(
      /<html([^>]*)\blang="[^"]*"([^>]*)>/i,
      `<html$1lang="${escapeHtmlAttr(rSsr.htmlLang)}" dir="${rSsr.dir}"$2>`
    );
    if (html.includes('<!-- SEO_HEAD_START -->') && html.includes('<!-- SEO_HEAD_END -->')) {
      html = html.replace(
        /<!-- SEO_HEAD_START -->[\s\S]*?<!-- SEO_HEAD_END -->/,
        `<!-- SEO_HEAD_START -->\n    ${retailerHeadBlock}\n    <!-- SEO_HEAD_END -->`
      );
    }
    const visitorCountryScript = `window.__VISITOR_COUNTRY__ = ${JSON.stringify(safeVisitorCountry)};`;
    const domainBootScript = `<script data-domain-boot="true">window.__INITIAL_DOMAIN__ = "devsparksoft.com.bd";${visitorCountryScript}</script>`;
    html = html.replace(/<script[^>]*data-domain-boot="true"[^>]*>[\s\S]*?<\/script>\s*/gi, '');
    html = html.replace(/<script>window\.__INITIAL_DOMAIN__ =[\s\S]*?<\/script>\s*/gi, '');
    if (html.includes('<!-- SSR_ROOT_START -->') && html.includes('<!-- SSR_ROOT_END -->')) {
      html = html.replace(
        /<div id="root">\s*<!-- SSR_ROOT_START -->[\s\S]*?<!-- SSR_ROOT_END -->\s*<\/div>/,
        `${domainBootScript}\n    <div id="root"><!-- SSR_ROOT_START -->${rSsr.bodyHtml}<!-- SSR_ROOT_END --></div>`
      );
    }
    return html;
  }

  const parsed = parseLocalePath(pathname);
  const normalizedBasePath = parsed.basePath.toLowerCase();
  const isNotFound = Boolean(options?.isNotFound) || !isKnownSiteRoute(pathname);

  // SEO metadata is derived strictly from the locale URL (never from visitor IP)
  const localizedSeo = getLocalizedRouteSeo(domain, pathname);
  const canonicalUrl = localizedSeo.canonicalUrl;

  const ssrBody = generateServerRenderedBodyHtml(
    domain,
    pathname,
    localizedSeo.language,
    safeVisitorCountry.countryCode,
    isNotFound
  );

  const pageTitle = localizedSeo.title;
  const pageDescription = localizedSeo.description;
  const pageKeywords = localizedSeo.keywords;
  const isLegalCenter = normalizedBasePath === '/legal';
  const legalSubPolicy = normalizedBasePath.startsWith('/legal/')
    ? resolveLegalPolicyBySlug(normalizedBasePath.slice('/legal/'.length))
    : null;
  const isRedPolicy =
    normalizedBasePath === '/red-policy-alert' ||
    normalizedBasePath === '/policy-alert' ||
    normalizedBasePath === '/terms/red-policy-alert';
  const isPriceSyndicate =
    normalizedBasePath === '/price-syndicate-alert' ||
    normalizedBasePath === '/syndicate-alert' ||
    normalizedBasePath === '/rental-kit-alert';
  const isRentalPolicy =
    normalizedBasePath === '/rental-policy' ||
    normalizedBasePath === '/terms/rental' ||
    normalizedBasePath === '/terms/rental-policy';
  const isRental =
    normalizedBasePath === '/rental' ||
    normalizedBasePath === '/rental-plan' ||
    normalizedBasePath === '/rent';
  const isFaqPage = normalizedBasePath === '/faq';
  const isTopUpPage = normalizedBasePath === '/top-up-starlink';

  const topUpSchemas = isTopUpPage
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: 'DSLink Starlink Top-Up with 10% Discount',
          provider: {
            '@type': 'Organization',
            name: 'DEV SPARK SOFT LIMITED (DSLink)',
            url: config.origin,
          },
          areaServed: ['Bangladesh', 'Worldwide'],
          serviceType: 'Starlink Subscription Top-Up and Local Payment Billing',
          description:
            'Save 10% on eligible Starlink packages and top-ups with bKash, Nagad, Upay, Rocket, Bank Transfer, or Card via DSLink Pay.',
          offers: createDefaultBillingPackages()
            .filter((pkg) => pkg.active)
            .map((pkg) => {
              const eligible = pkg.id !== 'pkg-global-priority';
              const discounted = eligible ? Math.round(pkg.monthlyFee * 0.9) : pkg.monthlyFee;
              return {
                '@type': 'Offer',
                name: pkg.name,
                priceCurrency: pkg.currency || 'BDT',
                price: String(discounted),
                availability: 'https://schema.org/InStock',
                url: canonicalUrl,
              };
            }),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          inLanguage: localizedSeo.inLanguage,
          url: canonicalUrl,
          mainEntity: TOP_UP_FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: localizedSeo.language === 'en' ? item.questionEn : item.questionBn,
            acceptedAnswer: {
              '@type': 'Answer',
              text: localizedSeo.language === 'en' ? item.answerEn : item.answerBn,
            },
          })),
        },
      ]
    : [];

  const isArticleRoute =
    !isNotFound &&
    (localizedSeo.isArticle ||
      isRedPolicy ||
      isPriceSyndicate ||
      isRentalPolicy ||
      isLegalCenter ||
      Boolean(legalSubPolicy));

  const catalogSchemas =
    isNotFound || localizedSeo.noindex
      ? []
      : buildCatalogSchemasForRoute(domain, normalizedBasePath, localizedSeo.language);

  const isWifiBillPublicPage = normalizedBasePath === '/wifibill';
  const wifiBillSchemas = isWifiBillPublicPage
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'DSLink WiFi Billing',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web, MikroTik RouterOS, OpenWrt',
          url: 'https://devsparksoft.com.bd/wifibill',
          creator: {
            '@type': 'Organization',
            name: 'DevSpark Soft (DEV SPARK SOFT LIMITED)',
            url: 'https://devsparksoft.com.bd',
          },
          offers: [
            { '@type': 'Offer', name: '3-Month Free Trial', price: '0', priceCurrency: 'BDT' },
            { '@type': 'Offer', name: 'Monthly Plan', price: '300', priceCurrency: 'BDT' },
            { '@type': 'Offer', name: '6-Month Plan', price: '1500', priceCurrency: 'BDT' },
            { '@type': 'Offer', name: 'Yearly Plan', price: '3000', priceCurrency: 'BDT' },
          ],
          description:
            'Multi-tenant MikroTik WiFi Billing Software and OpenWrt Hotspot Billing SaaS in Bangladesh with QR vouchers, captive portal, bKash/Nagad/DSLink Pay, and automated expiry.',
        },
      ]
    : [];

  const pageSchemas =
    isNotFound || localizedSeo.noindex
      ? []
      : isWifiBillPublicPage
      ? [...config.jsonLd, ...wifiBillSchemas]
      : isTopUpPage
      ? [...config.jsonLd, ...topUpSchemas]
      : isFaqPage
      ? [
          ...config.jsonLd,
          buildFaqPageJsonLd(
            getLocalizedFaqEntries(
              [...GENERAL_FAQ_ITEMS, ...RENTAL_FAQ_ITEMS],
              localizedSeo.language
            ),
            { inLanguage: localizedSeo.inLanguage, pageUrl: canonicalUrl }
          ),
        ]
      : isRental || isRentalPolicy
      ? [
          ...config.jsonLd,
          ...catalogSchemas,
          buildFaqPageJsonLd(
            getLocalizedFaqEntries(RENTAL_FAQ_ITEMS, localizedSeo.language),
            { inLanguage: localizedSeo.inLanguage, pageUrl: canonicalUrl }
          ),
        ]
      : normalizedBasePath === '/'
      ? [
          ...config.jsonLd,
          ...catalogSchemas,
          buildFaqPageJsonLd(
            getLocalizedFaqEntries(RENTAL_FAQ_ITEMS, localizedSeo.language),
            { inLanguage: localizedSeo.inLanguage, pageUrl: canonicalUrl }
          ),
        ]
      : [...config.jsonLd, ...catalogSchemas];

  const isKitDetailSubpage =
    normalizedBasePath.startsWith('/kits/') || normalizedBasePath.startsWith('/products/');
  const breadcrumbOrigin = config.origin;

  const breadcrumbSchema =
    !isNotFound && !localizedSeo.noindex && normalizedBasePath !== '/'
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: isKitDetailSubpage
              ? [
                  {
                    '@type': 'ListItem',
                    position: 1,
                    name: 'Home',
                    item: `${breadcrumbOrigin}${buildLocalePath('/', localizedSeo.language)}`,
                  },
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: 'Starlink Kits',
                    item: `${breadcrumbOrigin}${buildLocalePath('/kits', localizedSeo.language)}`,
                  },
                  {
                    '@type': 'ListItem',
                    position: 3,
                    name: pageTitle.split('|')[0].trim(),
                    item: canonicalUrl,
                  },
                ]
              : legalSubPolicy
              ? [
                  {
                    '@type': 'ListItem',
                    position: 1,
                    name: 'Home',
                    item: `${breadcrumbOrigin}${buildLocalePath('/', localizedSeo.language)}`,
                  },
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: 'Legal & Policies',
                    item: `${breadcrumbOrigin}${buildLocalePath('/Legal', localizedSeo.language)}`,
                  },
                  {
                    '@type': 'ListItem',
                    position: 3,
                    name: pageTitle.split('|')[0].trim(),
                    item: canonicalUrl,
                  },
                ]
              : [
                  {
                    '@type': 'ListItem',
                    position: 1,
                    name: 'Home',
                    item: `${breadcrumbOrigin}${buildLocalePath('/', localizedSeo.language)}`,
                  },
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: pageTitle.split('|')[0].trim(),
                    item: canonicalUrl,
                  },
                ],
          },
        ]
      : [];

  const jsonLdScripts = [...pageSchemas, ...breadcrumbSchema]
    .map(
      (schema) =>
        `<script type="application/ld+json" data-domain-seo="true">\n${JSON.stringify(schema, null, 2)}\n</script>`
    )
    .join('\n    ');

  const hreflangTags =
    isNotFound || localizedSeo.noindex
      ? ''
      : localizedSeo.hreflangLinks
          .map(
            (link) =>
              `<link rel="alternate" hreflang="${escapeHtmlAttr(link.hreflang)}" href="${escapeHtmlAttr(link.href)}" />`
          )
          .join('\n    ');

  const ogLocaleAlternateTags = localizedSeo.ogLocaleAlternates
    .map((loc) => `<meta property="og:locale:alternate" content="${escapeHtmlAttr(loc)}" />`)
    .join('\n    ');

  const safeTitle = escapeHtmlAttr(pageTitle);
  const safeDescription = escapeHtmlAttr(pageDescription);
  const safeKeywords = escapeHtmlAttr(pageKeywords);
  const safeCanonical = escapeHtmlAttr(canonicalUrl);
  const robotsValue =
    isNotFound || localizedSeo.noindex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  const routeOgImage =
    normalizedBasePath === '/kits/starlink-standard-4x' ||
    normalizedBasePath === '/products/starlink-standard-4x'
      ? PRODUCT_MEDIA_REGISTRY['starlink-standard-4x'].primaryPhoto!.fallbackSrc
      : normalizedBasePath === '/kits/starlink-standard-4x-bd-residential'
      ? PRODUCT_MEDIA_REGISTRY['starlink-standard-4x-bd-residential'].primaryPhoto!.fallbackSrc
      : normalizedBasePath === '/kits/starlink-mini-kit' ||
        normalizedBasePath === '/products/starlink-mini-kit'
      ? PRODUCT_MEDIA_REGISTRY['starlink-mini-kit'].primaryPhoto!.fallbackSrc
      : normalizedBasePath === '/kits/starlink-mini-bd-residential'
      ? PRODUCT_MEDIA_REGISTRY['starlink-mini-bd-residential'].primaryPhoto!.fallbackSrc
      : isRental
      ? PRODUCT_MEDIA_REGISTRY['starlink-rental-kit'].primaryPhoto!.fallbackSrc
      : config.ogImage;

  const ogImageWidth = '1254';
  const ogImageHeight = '1254';

  const ogImageUrl = routeOgImage.startsWith('http')
    ? routeOgImage
    : `${config.origin}${routeOgImage}`;

  const seoHeadBlock = `<!-- Primary Multilingual SEO Meta Tags (${config.domain} · ${localizedSeo.htmlLang}) -->
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDescription}" />
    <meta name="keywords" content="${safeKeywords}" />
    <meta http-equiv="content-language" content="${escapeHtmlAttr(localizedSeo.htmlLang)}" />
    <meta name="author" content="DEVSPARK LINK BY DEV SPARK SOFT LIMITED (DNCC/037306)" />
    <meta name="robots" content="${robotsValue}" />
    <meta name="googlebot" content="${robotsValue}" />
    <meta name="google-site-verification" content="${config.gscVerificationToken}" />
    <meta name="theme-color" content="${config.themeColor}" />
    ${(() => {
      const isPrivateRetailerApp = /^\/retailer(\/|$)/i.test(normalizedBasePath);
      const appTitle = isPrivateRetailerApp ? 'DSLink Retailer' : config.brandName;
      return `<meta name="application-name" content="${escapeHtmlAttr(appTitle)}" />
    <meta name="apple-mobile-web-app-title" content="${escapeHtmlAttr(appTitle)}" />
    ${isNotFound ? '' : `<link rel="canonical" href="${safeCanonical}" />`}
    ${hreflangTags}

    ${buildOfficialFaviconTags(isPrivateRetailerApp)}`;
    })()}

    <!-- OpenGraph / Facebook / WhatsApp Meta Tags -->
    <meta property="og:type" content="${isArticleRoute ? 'article' : 'website'}" />
    <meta property="og:site_name" content="${escapeHtmlAttr(config.ogSiteName)}" />
    <meta property="og:url" content="${safeCanonical}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDescription}" />
    <meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />
    <meta property="og:image:secure_url" content="${escapeHtmlAttr(ogImageUrl)}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="${ogImageWidth}" />
    <meta property="og:image:height" content="${ogImageHeight}" />
    <meta property="og:image:alt" content="${safeTitle}" />
    <meta property="og:locale" content="${escapeHtmlAttr(localizedSeo.ogLocale)}" />
    ${ogLocaleAlternateTags}

    <!-- Twitter / X Card Meta Tags -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${safeCanonical}" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDescription}" />
    <meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />
    <meta name="twitter:image:alt" content="${safeTitle}" />

    <!-- Schema.org JSON-LD Structured Data -->
    ${jsonLdScripts}`;

  let html = baseHtml;
  html = html.replace(
    /<html([^>]*)\blang="[^"]*"([^>]*)>/i,
    `<html$1lang="${localizedSeo.htmlLang}"$2>`
  );
  if (html.includes('<!-- SEO_HEAD_START -->') && html.includes('<!-- SEO_HEAD_END -->')) {
    html = html.replace(
      /<!-- SEO_HEAD_START -->[\s\S]*?<!-- SEO_HEAD_END -->/,
      `<!-- SEO_HEAD_START -->\n    ${seoHeadBlock}\n    <!-- SEO_HEAD_END -->`
    );
  }

  const visitorCountryScript = `window.__VISITOR_COUNTRY__ = ${JSON.stringify(safeVisitorCountry)};`;
  const domainBootScript = `<script data-domain-boot="true">window.__INITIAL_DOMAIN__ = "${config.domain}";${visitorCountryScript}</script>`;
  html = html.replace(/<script[^>]*data-domain-boot="true"[^>]*>[\s\S]*?<\/script>\s*/gi, '');
  html = html.replace(/<script>window\.__INITIAL_DOMAIN__ =[\s\S]*?<\/script>\s*/gi, '');

  if (html.includes('<!-- SSR_ROOT_START -->') && html.includes('<!-- SSR_ROOT_END -->')) {
    html = html.replace(
      /<div id="root">\s*<!-- SSR_ROOT_START -->[\s\S]*?<!-- SSR_ROOT_END -->\s*<\/div>/,
      `${domainBootScript}\n    <div id="root"><!-- SSR_ROOT_START -->${ssrBody}<!-- SSR_ROOT_END --></div>`
    );
  } else {
    html = html.replace(
      /<div id="root"><\/div>/,
      `${domainBootScript}\n    <div id="root"><!-- SSR_ROOT_START -->${ssrBody}<!-- SSR_ROOT_END --></div>`
    );
  }

  return html;
}
