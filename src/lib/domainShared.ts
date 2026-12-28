export type SupportedDomain = 'devsparksoft.com.bd' | 'dslink.cyou';

export const PRIMARY_CANONICAL_DOMAIN: SupportedDomain = 'devsparksoft.com.bd';
export const PRIMARY_CANONICAL_ORIGIN = 'https://devsparksoft.com.bd';

export const GSC_VERIFICATION_CODE = 'google2d34e96e89254a29';

export const OFFICIAL_FAVICON_VERSION = '20261129';
export const OFFICIAL_FAVICON_LOGO_URL = `/favicon-32x32.png?v=${OFFICIAL_FAVICON_VERSION}`;
export const BRAND_LOGO_VERSION = '20261201';
export const OFFICIAL_HEADER_LOGO_URL = `/assets/brand/devspark-logo.jpg?v=${BRAND_LOGO_VERSION}`;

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

  return PRIMARY_CANONICAL_DOMAIN;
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
