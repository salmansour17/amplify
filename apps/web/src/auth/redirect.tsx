import { useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';

/** The search parameters of the sign-in and sign-up pages: where to go once signed in. */
export interface AuthSearch {
  redirect?: string;
}

/**
 * Keeps a return path only if it stays on this site: it must start with one "/", so
 * "//evil.example" and "https://evil.example" are dropped. Anything else means the home page.
 */
export function safeRedirect(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return undefined;
  // Never back to the sign-in pages themselves, which would nest redirects without end.
  if (value === '/' || /^\/sign-(in|up)\b/.test(value)) return undefined;
  return value;
}

export function validateAuthSearch(search: Record<string, unknown>): AuthSearch {
  const redirect = safeRedirect(search.redirect);
  return redirect ? { redirect } : {};
}

/** Goes to a path on this site, replacing the current page in the history (as <Navigate replace>). */
export function GoTo({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    router.history.replace(href);
  }, [router, href]);
  return null;
}
