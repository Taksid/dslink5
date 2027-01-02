import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Browser-only Supabase client.
 * Uses ONLY the public Supabase URL and publishable/anon key from Vite client env vars.
 * Privileged service-role keys are NEVER referenced or bundled in browser code.
 */
const supabaseUrl = String(
  typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_SUPABASE_URL || '' : ''
).trim();
const supabasePublishableKey = String(
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || ''
    : ''
).trim();

export const isSupabaseBrowserConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabaseBrowser: SupabaseClient | null = (() => {
  if (!isSupabaseBrowserConfigured) return null;
  try {
    return createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch {
    return null;
  }
})();

export function getSupabaseBrowserClient(): SupabaseClient | null {
  return supabaseBrowser;
}

/**
 * In-memory admin session token store.
 * Custom server-issued tokens live strictly in JS/React memory (never localStorage/sessionStorage).
 */
let inMemoryAdminToken = '';
let inMemoryAdminEmail = '';
let inMemoryAdminExpiresAt = 0;

export function setAdminSession(token: string, email: string, expiresAtMs?: number): void {
  inMemoryAdminToken = String(token || '').trim();
  inMemoryAdminEmail = String(email || '').trim().toLowerCase();
  inMemoryAdminExpiresAt =
    typeof expiresAtMs === 'number' && Number.isFinite(expiresAtMs) ? expiresAtMs : 0;
}

export function getAdminAccessToken(): string {
  if (inMemoryAdminExpiresAt > 0 && Date.now() >= inMemoryAdminExpiresAt) {
    clearAdminSession();
    return '';
  }
  return inMemoryAdminToken;
}

export function getAdminSessionEmail(): string {
  if (inMemoryAdminExpiresAt > 0 && Date.now() >= inMemoryAdminExpiresAt) {
    clearAdminSession();
    return '';
  }
  return inMemoryAdminEmail;
}

export function getAdminSessionExpiresAt(): number {
  return inMemoryAdminExpiresAt;
}

export function clearAdminSession(): void {
  inMemoryAdminToken = '';
  inMemoryAdminEmail = '';
  inMemoryAdminExpiresAt = 0;
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('dslink_admin_jwt');
      window.localStorage.removeItem('dslink_admin_email');
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Returns the canonical live Site URL for Auth callbacks (never falls back to localhost when deployed).
 */
export function getCanonicalAuthRedirectUrl(path = '/admin/reset-password'): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${cleanPath}`;
  }
  return `https://devsparksoft.com.bd${cleanPath}`;
}

export function getAdminAuthHeadersSync(
  adminEmail?: string,
  extraHeaders?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(extraHeaders || {}),
  };
  const token = getAdminAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const email = (adminEmail || '').trim() || getAdminSessionEmail();
  if (email) {
    headers['x-admin-email'] = email;
  }
  return headers;
}

export async function getAdminAuthHeaders(
  adminEmail?: string,
  extraHeaders?: Record<string, string>
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(extraHeaders || {}),
  };

  let bearerToken = getAdminAccessToken();
  let resolvedEmail = (adminEmail || '').trim() || getAdminSessionEmail();

  if (supabaseBrowser) {
    try {
      const { data } = await supabaseBrowser.auth.getSession();
      if (data?.session?.access_token) {
        bearerToken = data.session.access_token;
        resolvedEmail = data.session.user?.email || resolvedEmail;
        const expMs = data.session.expires_at ? data.session.expires_at * 1000 : 0;
        setAdminSession(bearerToken, resolvedEmail, expMs);
      }
    } catch {
      // Keep in-memory token if Supabase session lookup fails
    }
  }

  if (resolvedEmail) {
    headers['x-admin-email'] = resolvedEmail;
  }
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  return headers;
}

export interface AdminMagicLinkVerifyOutcome {
  ok: boolean;
  accessToken?: string;
  email?: string;
  role?: string;
  expiresAt?: number;
  authMethod?: string;
  nextPath?: string;
  error?: string;
}

const magicTokenVerifyCache = new Map<string, Promise<AdminMagicLinkVerifyOutcome>>();
let activeUrlMagicVerifyPromise: Promise<AdminMagicLinkVerifyOutcome> | null = null;

export function verifyAdminMagicTokenOnce(rawToken: string): Promise<AdminMagicLinkVerifyOutcome> {
  const cleanToken = String(rawToken || '').trim();
  const existing = magicTokenVerifyCache.get(cleanToken);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<AdminMagicLinkVerifyOutcome> => {
    try {
      const verifyRes = await fetch('/api/admin/magic-link/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ token: cleanToken }),
      });
      const verifyData = await verifyRes.json().catch(() => null);
      if (!verifyRes.ok || !verifyData?.success || !verifyData?.accessToken) {
        return {
          ok: false,
          error:
            verifyData?.error ||
            'This authentication link is invalid or has already been used. Please request a new link.',
        };
      }
      const verifiedToken = String(verifyData.accessToken);
      const verifiedEmail = String(verifyData.user?.email || '').trim().toLowerCase();
      const verifiedRole = String(verifyData.user?.role || 'admin');
      const expMs = Number(verifyData.expiresAt || 0);
      setAdminSession(verifiedToken, verifiedEmail, expMs);
      return {
        ok: true,
        accessToken: verifiedToken,
        email: verifiedEmail,
        role: verifiedRole,
        expiresAt: expMs,
        authMethod: String(verifyData.authMethod || 'admin_session'),
        nextPath: typeof verifyData.nextPath === 'string' ? verifyData.nextPath : undefined,
      };
    } catch {
      return {
        ok: false,
        error: 'Could not verify your sign-in link right now. Please request a new link.',
      };
    }
  })();

  magicTokenVerifyCache.set(cleanToken, promise);
  return promise;
}

export function verifyAdminMagicTokenFromUrlOnce(): {
  hasMagicToken: boolean;
  fallbackNext: string;
  promise: Promise<AdminMagicLinkVerifyOutcome> | null;
} {
  if (typeof window === 'undefined') {
    return { hasMagicToken: false, fallbackNext: '/hugli', promise: null };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const rawNext = String(params.get('next') || '').trim();
    const fallbackNext =
      rawNext.startsWith('/hugli') && !rawNext.startsWith('/hugli/login') && !rawNext.startsWith('/hugli/reset-password')
        ? rawNext
        : '/hugli';
    const magicToken = (params.get('magic_token') || '').trim();
    if (magicToken) {
      params.delete('magic_token');
      const strippedSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${strippedSearch ? `?${strippedSearch}` : ''}${window.location.hash}`
      );
      const promise = verifyAdminMagicTokenOnce(magicToken);
      activeUrlMagicVerifyPromise = promise;
      return { hasMagicToken: true, fallbackNext, promise };
    }
    if (activeUrlMagicVerifyPromise) {
      return { hasMagicToken: true, fallbackNext, promise: activeUrlMagicVerifyPromise };
    }
  } catch {
    // ignore URL parse error
  }
  return { hasMagicToken: false, fallbackNext: '/hugli', promise: null };
}
