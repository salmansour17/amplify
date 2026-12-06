/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The Supabase project URL (P0-14). Read from the .env file at the repository root. */
  readonly VITE_SUPABASE_URL?: string;
  /** The project's publishable (anon) key. Public by design; never the secret key. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
