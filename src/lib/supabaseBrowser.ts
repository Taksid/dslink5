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

export const supabaseBrowser: SupabaseClient | null = isSupabaseBrowserConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  return supabaseBrowser;
}

/**
 * Returns the canonical live Site URL for Auth callbacks (never falls back to localhost when deployed).
 */
export function getCanonicalAuthRedirectUrl(path = '/admin/global'): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${cleanPath}`;
  }
  return `https://devsparksoft.com.bd${cleanPath}`;
}

export async function getAdminAuthHeaders(
  adminEmail?: string,
  extraHeaders?: Record<string, string>
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(extraHeaders || {}),
  };

  const resolvedEmail =
    (adminEmail || '').trim() ||
    (typeof window !== 'undefined' ? window.localStorage.getItem('dslink_admin_email') || '' : '').trim();
  if (resolvedEmail) {
    headers['x-admin-email'] = resolvedEmail;
  }

  let bearerToken =
    typeof window !== 'undefined' ? (window.sessionStorage.getItem('dslink_admin_jwt') || '').trim() : '';

  if (supabaseBrowser) {
    try {
      const { data } = await supabaseBrowser.auth.getSession();
      if (data?.session?.access_token) {
        bearerToken = data.session.access_token;
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem('dslink_admin_jwt', bearerToken);
        }
      }
    } catch {
      // Fall back to stored session token
    }
  }

  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  return headers;
}

