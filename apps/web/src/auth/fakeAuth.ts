import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import type { AuthApi } from './supabase.ts';

/** A signed-in session as tests need it. Only the fields the app reads are real. */
export function testSession(email = 'owner@agency.example'): Session {
  return {
    access_token: 'test-access-token',
    refresh_token: 'test-refresh-token',
    token_type: 'bearer',
    expires_in: 3600,
    user: { id: '019aee00-0000-7000-8000-000000001001', email } as Session['user'],
  };
}

type Result = { data: Record<string, unknown>; error: { code: string; message: string } | null };

/**
 * A stand-in for Supabase Auth in tests. It records each call, answers with `results` when one is
 * given for that method, and lets a test change the session as Supabase would.
 */
export function fakeAuth(
  initial: Session | null,
  results: Partial<Record<keyof AuthApi, Result>> = {},
) {
  const calls: { method: keyof AuthApi; args: unknown[] }[] = [];
  let listeners: ((event: AuthChangeEvent, session: Session | null) => void)[] = [];
  let session = initial;

  const answer = (method: keyof AuthApi, args: unknown[], fallback: Result) => {
    calls.push({ method, args });
    return Promise.resolve(results[method] ?? fallback);
  };
  const ok: Result = { data: { session: null, user: null }, error: null };

  const api = {
    getSession: () => Promise.resolve({ data: { session }, error: null }),
    onAuthStateChange: (listener: (event: AuthChangeEvent, next: Session | null) => void) => {
      listeners.push(listener);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              listeners = listeners.filter((other) => other !== listener);
            },
          },
        },
      };
    },
    signInWithPassword: (...args: unknown[]) => answer('signInWithPassword', args, ok),
    signInWithOtp: (...args: unknown[]) => answer('signInWithOtp', args, ok),
    signInWithOAuth: (...args: unknown[]) => answer('signInWithOAuth', args, ok),
    signUp: (...args: unknown[]) => answer('signUp', args, ok),
    signOut: (...args: unknown[]) => {
      setSession(null);
      return answer('signOut', args, { data: {}, error: null });
    },
  } as unknown as AuthApi;

  function setSession(next: Session | null) {
    session = next;
    for (const listener of listeners) listener(next ? 'SIGNED_IN' : 'SIGNED_OUT', next);
  }

  return { api, calls, setSession };
}
