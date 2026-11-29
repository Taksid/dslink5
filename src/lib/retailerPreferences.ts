import {
  OFFICIAL_APPLE_TOUCH_ICON,
  OFFICIAL_FAVICON_VERSION,
  RETAILER_APPLE_TOUCH_ICON,
  RETAILER_PWA_VERSION,
} from './productMedia';

export const RETAILER_PREF_COUNTRY_KEY = 'dslink_retailer_country_pref_v1';
export const RETAILER_PREF_REGION_KEY = 'dslink_retailer_region_mode_v1';
export const RETAILER_PREF_LANG_KEY = 'dslink_retailer_lang_pref_v1';
export const RETAILER_RETURN_URL_KEY = 'dslink_retailer_return_url_v1';

export type RetailerRegionMode = 'bangladesh' | 'international';

export interface SavedRetailerPrefs {
  regionMode: RetailerRegionMode;
  countrySlug: string;
  lang: string;
}

export function loadRetailerPreferences(): SavedRetailerPrefs {
  if (typeof window === 'undefined') {
    return { regionMode: 'bangladesh', countrySlug: 'BD', lang: 'bn' };
  }
  try {
    const rawRegion = window.localStorage.getItem(RETAILER_PREF_REGION_KEY);
    const rawSlug = window.localStorage.getItem(RETAILER_PREF_COUNTRY_KEY) || '';
    const rawLang = window.localStorage.getItem(RETAILER_PREF_LANG_KEY) || '';
    const regionMode: RetailerRegionMode =
      rawRegion === 'international' || (rawSlug && rawSlug.toUpperCase() !== 'BD')
        ? 'international'
        : 'bangladesh';
    const countrySlug = rawSlug || (regionMode === 'bangladesh' ? 'BD' : 'USA');
    const lang = rawLang || (regionMode === 'bangladesh' ? 'bn' : 'en');
    return { regionMode, countrySlug, lang };
  } catch {
    return { regionMode: 'bangladesh', countrySlug: 'BD', lang: 'bn' };
  }
}

export function saveRetailerPreferences(partial: Partial<SavedRetailerPrefs>): void {
  if (typeof window === 'undefined') return;
  try {
    if (partial.regionMode) {
      window.localStorage.setItem(RETAILER_PREF_REGION_KEY, partial.regionMode);
    }
    if (partial.countrySlug !== undefined) {
      window.localStorage.setItem(RETAILER_PREF_COUNTRY_KEY, partial.countrySlug);
    }
    if (partial.lang) {
      window.localStorage.setItem(RETAILER_PREF_LANG_KEY, partial.lang);
    }
  } catch {
    // ignore storage restrictions
  }
}

export function setPendingRetailerReturnUrl(pathWithQuery: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (pathWithQuery.startsWith('/retailer')) {
      window.sessionStorage.setItem(RETAILER_RETURN_URL_KEY, pathWithQuery);
    }
  } catch {
    // ignore
  }
}

export function consumePendingRetailerReturnUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.sessionStorage.getItem(RETAILER_RETURN_URL_KEY);
    if (val) {
      window.sessionStorage.removeItem(RETAILER_RETURN_URL_KEY);
      if (val.startsWith('/retailer') && !val.startsWith('/retailer/login')) {
        return val;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Dynamically swaps <link rel="manifest"> and apple-touch-icon for the DSLink Retailer
 * experience so installing from /retailer, /BD, or /retailer/portal installs "DSLink Retailer",
 * while restoring the main storefront manifest when leaving retailer routes.
 */
export function useRetailerPwaManifest(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  const manifestHref = enabled
    ? `/retailer-manifest.json?v=${RETAILER_PWA_VERSION}`
    : `/manifest.json?v=${OFFICIAL_FAVICON_VERSION}`;
  const appleIconHref = enabled ? RETAILER_APPLE_TOUCH_ICON : OFFICIAL_APPLE_TOUCH_ICON;
  const appTitle = enabled ? 'DSLink Retailer' : 'DEVSPARK LINK';

  let manifestLink = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
  if (!manifestLink) {
    manifestLink = document.createElement('link');
    manifestLink.rel = 'manifest';
    document.head.appendChild(manifestLink);
  }
  if (manifestLink.getAttribute('href') !== manifestHref) {
    manifestLink.setAttribute('href', manifestHref);
  }

  let appleIcon = document.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement | null;
  if (appleIcon && appleIcon.getAttribute('href') !== appleIconHref) {
    appleIcon.setAttribute('href', appleIconHref);
  }

  let titleMeta = document.querySelector(
    'meta[name="apple-mobile-web-app-title"]'
  ) as HTMLMetaElement | null;
  if (!titleMeta) {
    titleMeta = document.createElement('meta');
    titleMeta.name = 'apple-mobile-web-app-title';
    document.head.appendChild(titleMeta);
  }
  titleMeta.content = appTitle;
}

/**
 * Best-effort cleanup of any browser caches on retailer logout so private data is never retained.
 */
export async function clearPrivateBrowserCachesOnLogout(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(RETAILER_RETURN_URL_KEY);
  } catch {
    // ignore
  }
  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(
        keys
          .filter((k) => /retailer|private|api|pages/i.test(k))
          .map((k) => window.caches.delete(k))
      );
    }
  } catch {
    // ignore
  }
}
