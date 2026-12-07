/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The Supabase project URL (P0-14). Read from the .env file at the repository root. */
  readonly VITE_SUPABASE_URL?: string;
  /** The project's publishable (anon) key. Public by design; never the secret key. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /**
   * Where the API is, when it is on another domain (staging, P0-19), such as
   * https://amplify-staging-api.fly.dev. Unset in development: Vite passes /api to the local API.
   */
  readonly VITE_API_URL?: string;
  /** "true" for a local demo without Supabase: the seeded demo users sign in in one click (ADR 17). */
  readonly VITE_DEMO_SIGN_IN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
