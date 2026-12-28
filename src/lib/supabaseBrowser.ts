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
