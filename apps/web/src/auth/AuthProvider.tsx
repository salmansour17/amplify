import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { AuthApi } from './supabase.ts';

export type AuthStatus = 'loading' | 'signed-in' | 'signed-out' | 'unconfigured';

export interface AuthState {
  status: AuthStatus;
  session: Session | null;
  /** Null when Supabase is not configured. */
  api: AuthApi | null;
}

const AuthContext = createContext<AuthState | null>(null);

/** Keeps the Supabase session for the whole app and follows sign-in, sign-out and refreshes. */
export function AuthProvider({ api, children }: { api: AuthApi | null; children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(api !== null);

  useEffect(() => {
    if (!api) return;
    let active = true;
    void api.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });
    const { data } = api.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [api]);

  const value = useMemo<AuthState>(() => {
    let status: AuthStatus = 'signed-out';
    if (!api) status = 'unconfigured';
    else if (loading) status = 'loading';
    else if (session) status = 'signed-in';
    return { status, session, api };
  }, [api, loading, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error('useAuth needs an AuthProvider');
  return state;
}
