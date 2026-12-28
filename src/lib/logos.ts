/**
 * Logo.dev API Integration with Session & LocalStorage Caching Mechanism
 * Public token: pk_VAkAzG28Qve-BdlRPZDa6Q
 * Docs: https://logo.dev
 */

const metaEnv = typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined;
const LOGO_DEV_TOKEN =
  (metaEnv &&
    (metaEnv.VITE_LOGO_DEV_PUBLISHABLE_KEY ||
      metaEnv.VITE_LOGO_DEV_TOKEN ||
      metaEnv.VITE_LOGO_DEV_PUBLIC_KEY ||
      metaEnv.LOGO_DEV_TOKEN ||
      metaEnv.LOGO_DEV_PUBLIC_KEY)) ||
  'pk_SGCX8xLAT3u5sjZWxTawpA';
const LOCAL_STORAGE_CACHE_KEY = 'dslink_logo_cache_v1';

export interface LogoOptions {
  size?: number;
  format?: 'png' | 'jpg' | 'webp';
  theme?: 'dark' | 'light';
  retina?: boolean;
  greyscale?: boolean;
  fallback?: 'monogram' | '404';
}

interface LogoCacheEntry {
  url: string;
  status: 'loaded' | 'failed';
  timestamp: number;
}

// Fast In-Memory Cache Map
const memoryLogoCache = new Map<string, LogoCacheEntry>();

// Read initial persistent cache from localStorage
function loadCacheFromStorage(): Record<string, LogoCacheEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

// Write cache update to localStorage
function saveCacheToStorage(cache: Record<string, LogoCacheEntry>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore quota / private browsing errors
  }
}

// Bootstrap memory cache from storage
if (typeof window !== 'undefined') {
  const stored = loadCacheFromStorage();
  Object.entries(stored).forEach(([key, val]) => {
    memoryLogoCache.set(key, val);
  });
}

/**
 * Check if a logo URL is cached as failed to avoid redundant network attempts
 */
export function isLogoFailed(url: string): boolean {
  if (!url) return true;
  const entry = memoryLogoCache.get(url);
  return entry?.status === 'failed';
}

/**
 * Check if a logo URL is cached as successfully loaded
 */
export function isLogoLoaded(url: string): boolean {
  if (!url) return false;
  const entry = memoryLogoCache.get(url);
  return entry?.status === 'loaded';
}

/**
 * Record logo load status into both memory and persistent storage
 */
export function recordLogoStatus(url: string, status: 'loaded' | 'failed') {
  if (!url) return;
  const entry: LogoCacheEntry = {
    url,
    status,
    timestamp: Date.now()
  };
  memoryLogoCache.set(url, entry);

  if (typeof window !== 'undefined') {
    const stored = loadCacheFromStorage();
    stored[url] = entry;
    saveCacheToStorage(stored);
  }
}

/**
 * Returns a high-res Logo.dev CDN image URL for any brand domain using VITE_LOGO_DEV_TOKEN,
 * falling back to the same-origin `/api/logo/:domain` proxy when no browser token is set.
 */
export function getLogoDevUrl(domain: string, options: LogoOptions = {}): string {
  const {
    size = 256,
    format = 'png',
    theme = 'dark',
    retina = true,
    fallback = 'monogram'
  } = options;

  const cleanDomain = String(domain || '').trim().toLowerCase().replace(/[^a-z0-9.-]/g, '');
  if (!cleanDomain) return '';

  if (!LOGO_DEV_TOKEN) {
    return `/api/logo/${encodeURIComponent(cleanDomain)}?size=${size}`;
  }

  const params = new URLSearchParams();
  params.set('token', LOGO_DEV_TOKEN);
  if (size) params.set('size', size.toString());
  if (format) params.set('format', format);
  if (theme) params.set('theme', theme);
  if (retina) params.set('retina', 'true');
  if (fallback) params.set('fallback', fallback);

  return `https://img.logo.dev/${cleanDomain}?${params.toString()}`;
}

/**
 * Background Preloader for Logo.dev URLs to warm browser disk & memory cache
 */
export function preloadLogo(url: string): Promise<boolean> {
  if (!url || typeof window === 'undefined') return Promise.resolve(false);

  const existing = memoryLogoCache.get(url);
  if (existing) {
    return Promise.resolve(existing.status === 'loaded');
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.src = url;
    img.onload = () => {
      recordLogoStatus(url, 'loaded');
      resolve(true);
    };
    img.onerror = () => {
      recordLogoStatus(url, 'failed');
      resolve(false);
    };
  });
}

// Official brand logos from Logo.dev API
export const STARLINK_LOGO_URL = getLogoDevUrl('starlink.com', { size: 300, format: 'png', theme: 'dark' });
export const SPACEX_LOGO_URL = getLogoDevUrl('spacex.com', { size: 300, format: 'png', theme: 'dark' });

// Official Approved DevSpark Link Brand Logo (trimmed 292x56, black background, cyan dish + DEVSPARKLINK wordmark)
export const OFFICIAL_HEADER_LOGO_URL = '/assets/brand/devspark-logo.png?v=20261201';
export const OFFICIAL_HEADER_LOGO_LIGHT_URL = '/assets/brand/devspark-logo.png?v=20261201';
export const OFFICIAL_BRAND_LOGO_URL = OFFICIAL_HEADER_LOGO_URL;
export const APP_LOGO_URL = OFFICIAL_HEADER_LOGO_URL;
export const DSLINK_LOGO_TRANSPARENT = OFFICIAL_HEADER_LOGO_URL;
export const DSLINK_LOGO_LIGHT = OFFICIAL_HEADER_LOGO_LIGHT_URL;
export const DSLINK_LOGO_PNG = '/assets/brand/devspark-logo.png?v=20261201';
export const DSLINK_LOGO_LIGHT_PNG = '/assets/brand/devspark-logo.png?v=20261201';
export const DSLINK_LOGO_BLACK_BG = OFFICIAL_HEADER_LOGO_URL;

// Mobile Financial Services (MFS) Logos in Bangladesh (verified local vector assets)
export const BKASH_LOGO_URL = '/assets/logos/bkash.svg';
export const NAGAD_LOGO_URL = '/assets/logos/nagad.svg';
export const ROCKET_LOGO_URL = '/assets/logos/rocket.svg';
export const UPAY_LOGO_URL = '/assets/logos/upay.svg';

// Card & Gateway Logos (verified local vector assets)
export const VISA_LOGO_URL = '/assets/logos/visa.svg';
export const MASTERCARD_LOGO_URL = '/assets/logos/mastercard.svg';
export const AMEX_LOGO_URL = '/assets/logos/amex.svg';
export const BANGLA_QR_LOGO_URL = '/assets/logos/bangla-qr.svg';
export const NPSB_LOGO_URL = '/assets/logos/npsb.svg';
export const COD_LOGO_URL = '/assets/logos/cod.svg';
export const SSLCOMMERZ_LOGO_URL = '/assets/logos/npsb.svg';

// Major Bank Logos (verified local vector/PNG assets)
export const CITY_BANK_LOGO_URL = '/assets/logos/city-bank.svg';
export const BRAC_BANK_LOGO_URL = '/assets/logos/brac-bank.svg';
export const ISLAMI_BANK_LOGO_URL = '/assets/logos/islami-bank.svg';
export const EBL_BANK_LOGO_URL = '/assets/logos/ebl.png';

// Delivery Courier Partner Logos (verified local vector/PNG assets)
export const PATHAO_LOGO_URL = '/assets/logos/pathao.svg';
export const REDX_LOGO_URL = '/assets/logos/redx.png';
export const STEADFAST_LOGO_URL = '/assets/logos/steadfast.svg';
export const DHL_LOGO_URL = '/assets/logos/dhl.svg';
export const FEDEX_LOGO_URL = '/assets/logos/fedex.svg';

/**
 * Local assets under /assets/logos/ require no external CDN pre-warming.
 */
export function warmPaymentLogoCache() {
  return;
}
