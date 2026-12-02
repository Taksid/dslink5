import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Browser-only Supabase client.
 * Uses ONLY the public Supabase URL and publishable/anon key from Vite client env vars.
 * Privileged service-role keys are NEVER referenced or bundled in browser code.
 */
const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabasePublishableKey = String(
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    ''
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
