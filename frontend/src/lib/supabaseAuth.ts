const DEFAULT_SUPABASE_URL = 'https://jfdyctdpryfexdybwage.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_SfhqSVNz6wJ837UjHtqjAw_gUnj20tP';

export function getSupabaseUrl(): string {
  return (import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/$/, '');
}

export function getSupabasePublishableKey(): string {
  return import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || DEFAULT_SUPABASE_PUBLISHABLE_KEY;
}

export function startSupabaseGoogleSignIn(): void {
  const redirectTo = `${window.location.origin}/auth`;
  const url =
    `${getSupabaseUrl()}/auth/v1/authorize?provider=google` +
    `&redirect_to=${encodeURIComponent(redirectTo)}`;
  window.location.assign(url);
}

export function consumeSupabaseAuthCallback(): {
  accessToken: string | null;
  error: string | null;
} {
  if (typeof window === 'undefined' || !window.location.hash) {
    return { accessToken: null, error: null };
  }
  const hash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const params = new URLSearchParams(hash);
  const accessToken = params.get('access_token');
  const error = params.get('error_description') || params.get('error');

  if (accessToken || error) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  return { accessToken, error };
}
