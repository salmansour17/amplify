import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import type { AuthApi } from './supabase.ts';

const STORAGE_KEY = 'amplify.demo-session';

/** The seeded demo users (packages/db seed), offered as one-click sign-ins. */
export const DEMO_USERS = [
  { email: 'owner@agency.example', role: 'agencyOwner' },
  { email: 'editor@agency.example', role: 'agencyEditor' },
  { email: 'reviewer@client.example', role: 'clientReviewer' },
  { email: 'owner@business.example', role: 'businessOwner' },
] as const;

/** Only the seeded demo users have `.example` emails; the API checks the same (ADR 17). */
const DEMO_EMAIL = /^[^\s@]+@[^\s@]+\.example$/i;

export function demoSession(email: string): Session {
  const normalised = email.trim().toLowerCase();
  return {
    access_token: `demo:${normalised}`,
    refresh_token: '',
    token_type: 'bearer',
    expires_in: 86_400,
    user: { id: normalised, email: normalised } as Session['user'],
  };
}

function stored(storage: Storage): Session | null {
  const email = storage.getItem(STORAGE_KEY);
  return email && DEMO_EMAIL.test(email) ? demoSession(email) : null;
}

const failure = (code: string) => ({
  data: { session: null, user: null },
  error: { code, message: code },
});

/**
 * Demo sign-in for local demos (ADR 17), in the shape of Supabase Auth: any seeded `.example`
 * demo user signs in with any password, and the session stays in this browser. The API decides
 * whether the email is a real demo user. Magic links, Google and sign-up are not offered.
 */
export function createDemoAuthApi(storage: Storage = window.localStorage): AuthApi {
  let listeners: ((event: AuthChangeEvent, session: Session | null) => void)[] = [];
  const emit = (next: Session | null) => {
    for (const listener of listeners) listener(next ? 'SIGNED_IN' : 'SIGNED_OUT', next);
  };

  return {
    getSession: () => Promise.resolve({ data: { session: stored(storage) }, error: null }),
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
    signInWithPassword: ({ email }: { email: string }) => {
      if (!DEMO_EMAIL.test(email.trim())) return Promise.resolve(failure('invalid_credentials'));
      const session = demoSession(email);
      storage.setItem(STORAGE_KEY, session.user.email ?? '');
      emit(session);
      return Promise.resolve({ data: { session, user: session.user }, error: null });
    },
    signInWithOtp: () => Promise.resolve(failure('otp_disabled')),
    signInWithOAuth: () => Promise.resolve(failure('provider_disabled')),
    signUp: () => Promise.resolve(failure('signup_disabled')),
    signOut: () => {
      storage.removeItem(STORAGE_KEY);
      emit(null);
      return Promise.resolve({ error: null });
    },
  } as unknown as AuthApi;
}

/** True when this build was asked for demo sign-in and has no Supabase project. */
export function demoSignInEnabled(env: ImportMetaEnv = import.meta.env): boolean {
  return env.VITE_DEMO_SIGN_IN === 'true' && !env.VITE_SUPABASE_URL;
}
