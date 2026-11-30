import { ISO_COUNTRIES, RETAILER_LANGUAGES, type IsoCountryRecord } from '../data/isoCountries';
import type { AppLanguage } from './i18n';
import { translateUiPhrase } from './globalTranslator';

export interface StorefrontCountryMarket {
  iso2: string;
  slug: string;
  name: string;
  region: string;
  defaultLang: string;
  supportedLangs: string[];
  currency: string;
  fulfillmentStatus: string;
}

export const WORLDWIDE_MARKET: StorefrontCountryMarket = {
  iso2: 'WW',
  slug: 'worldwide',
  name: 'Worldwide / Global Market',
  region: 'Global',
  defaultLang: 'en',
  supportedLangs: ['en', 'bn', 'my', 'zh-hans', 'ar', 'es', 'fr', 'de'],
  currency: 'USD',
  fulfillmentStatus: 'live_dhl',
};

export const STOREFRONT_COUNTRIES: StorefrontCountryMarket[] = [
  {
    iso2: 'BD',
    slug: 'BD',
    name: 'Bangladesh',
    region: 'South Asia',
    defaultLang: 'bn',
    supportedLangs: ['bn', 'en', 'my', 'zh-hans', 'ar'],
    currency: 'BDT',
    fulfillmentStatus: 'live_local',
  },
  {
    iso2: 'US',
    slug: 'USA',
    name: 'United States',
    region: 'North America',
    defaultLang: 'en',
    supportedLangs: ['en', 'es', 'zh-hans', 'ar', 'fr'],
    currency: 'USD',
    fulfillmentStatus: 'live_dhl',
  },
  {
    iso2: 'AE',
    slug: 'AE',
    name: 'United Arab Emirates',
    region: 'Middle East',
    defaultLang: 'ar',
    supportedLangs: ['ar', 'en', 'hi', 'ur'],
    currency: 'AED',
    fulfillmentStatus: 'live_dhl',
  },
  {
    iso2: 'MM',
    slug: 'MM',
    name: 'Myanmar',
    region: 'Southeast Asia',
    defaultLang: 'my',
    supportedLangs: ['my', 'en', 'zh-hans'],
    currency: 'MMK',
    fulfillmentStatus: 'live_dhl',
  },
  {
    iso2: 'GB',
    slug: 'GB',
    name: 'United Kingdom',
    region: 'Europe',
    defaultLang: 'en',
    supportedLangs: ['en', 'ar', 'fr', 'de'],
    currency: 'GBP',
    fulfillmentStatus: 'live_dhl',
  },
  {
    iso2: 'CA',
    slug: 'CA',
    name: 'Canada',
    region: 'North America',
    defaultLang: 'en',
    supportedLangs: ['en', 'fr', 'zh-hans'],
    currency: 'CAD',
    fulfillmentStatus: 'live_dhl',
  },
  {
    iso2: 'AU',
    slug: 'AU',
    name: 'Oceania',
    region: 'Oceania',
    defaultLang: 'en',
    supportedLangs: ['en', 'zh-hans'],
    currency: 'AUD',
    fulfillmentStatus: 'live_dhl',
  },
  {
    iso2: 'SG',
    slug: 'SG',
    name: 'Singapore',
    region: 'Southeast Asia',
    defaultLang: 'en',
    supportedLangs: ['en', 'zh-hans', 'ms', 'ta'],
    currency: 'SGD',
    fulfillmentStatus: 'live_dhl',
  },
  {
    iso2: 'SA',
    slug: 'SA',
    name: 'Saudi Arabia',
    region: 'Middle East',
    defaultLang: 'ar',
    supportedLangs: ['ar', 'en', 'ur'],
    currency: 'SAR',
    fulfillmentStatus: 'live_dhl',
  },
  {
    iso2: 'DE',
    slug: 'DE',
    name: 'Germany',
    region: 'Europe',
    defaultLang: 'de',
    supportedLangs: ['de', 'en', 'tr', 'ru'],
    currency: 'EUR',
    fulfillmentStatus: 'live_dhl',
  },
  ...ISO_COUNTRIES.map((c): StorefrontCountryMarket => ({
    iso2: c.iso2,
    slug: c.slug,
    name: c.name,
    region: c.region,
    defaultLang: c.defaultLang || 'en',
    supportedLangs: Array.from(new Set(['en', c.defaultLang || 'en', ...(c.supportedLangs || [])])),
    currency: c.currency || 'USD',
    fulfillmentStatus: c.fulfillmentStatus || 'live_dhl',
  })),
];

export function getStorefrontCountry(countryCodeOrSlug?: string | null): StorefrontCountryMarket {
  if (!countryCodeOrSlug) return STOREFRONT_COUNTRIES[0]; // BD default
  const clean = countryCodeOrSlug.trim().toUpperCase();
  const found = STOREFRONT_COUNTRIES.find(
    (c) => c.iso2 === clean || c.slug.toUpperCase() === clean || c.name.toUpperCase() === clean
  );
  if (found) return found;
  return WORLDWIDE_MARKET;
}

export function isRtlLanguage(lang: string): boolean {
  const meta = RETAILER_LANGUAGES[lang.toLowerCase()];
  return meta?.dir === 'rtl' || ['ar', 'ur', 'fa', 'he'].includes(lang.toLowerCase());
}

export function detectBrowserPreferredLanguage(supportedLangs: string[]): string {
  if (typeof window === 'undefined') return 'en';
  const navLangs = navigator.languages || [navigator.language || 'en'];
  for (const nl of navLangs) {
    const primary = nl.split('-')[0].toLowerCase();
    if (supportedLangs.includes(primary)) return primary;
    if (supportedLangs.includes(nl.toLowerCase())) return nl.toLowerCase();
  }
  return supportedLangs[0] || 'en';
}

export const COUNTRY_STORAGE_KEY = 'dslink_storefront_country_v2';
export const LANG_STORAGE_KEY = 'dslink_storefront_lang_v2';

export function getSavedCountryPreference(): string {
  if (typeof window === 'undefined') return 'BD';
  try {
    return window.localStorage.getItem(COUNTRY_STORAGE_KEY) || 'BD';
  } catch {
    return 'BD';
  }
}

export function saveCountryPreference(countryCode: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COUNTRY_STORAGE_KEY, countryCode);
    window.dispatchEvent(new CustomEvent('dslink-country-change', { detail: { countryCode } }));
  } catch {}
}

export function getSavedLangPreference(): string {
  if (typeof window === 'undefined') return 'bn';
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY) || 'bn';
  } catch {
    return 'bn';
  }
}

export function saveLangPreference(lang: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    window.dispatchEvent(new CustomEvent('dslink-lang-change', { detail: { lang } }));
  } catch {}
}
