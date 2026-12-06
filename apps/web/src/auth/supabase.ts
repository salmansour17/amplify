import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@supabase/supabase-js';

/** The parts of Supabase Auth the web app uses. Tests pass a stand-in with the same shape. */
export type AuthApi = Pick<
  SupabaseClient['auth'],
  | 'getSession'
  | 'onAuthStateChange'
  | 'signInWithPassword'
  | 'signInWithOtp'
  | 'signInWithOAuth'
  | 'signUp'
  | 'signOut'
>;

/**
 * Supabase Auth for this browser, or null when the project is not configured (.env.example).
 * PKCE flow: magic links and Google return with a one-time code that only this browser can
 * exchange, and the client exchanges it on load.
 */
export function createAuthApi(): AuthApi | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
    },
  }).auth;
}

/**
 * Where Supabase sends people back after a magic link, an email confirmation or Google: the page
 * they were on their way to (a path on this site), or the home page.
 */
export function returnUrl(path = '/'): string {
  return `${window.location.origin}${path}`;
}
