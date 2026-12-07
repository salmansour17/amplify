import { Button, ErrorState, TextField } from '@amplify/ui';
import { Link, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthLayout, Notice, OrDivider } from './AuthLayout.tsx';
import { DEMO_USERS, demoSignInEnabled } from './demo.ts';
import { useAuth } from './AuthProvider.tsx';
import { authErrorKey } from './errors.ts';
import { GoTo } from './redirect.tsx';
import { returnUrl } from './supabase.ts';

type Sent = 'magic-link' | null;

/** Sign in with email and password, a magic link by email, or Google (P0-14). */
export function SignInPage() {
  const { t } = useTranslation();
  const { status, api } = useAuth();
  const search = useSearch({ from: '/sign-in' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent>(null);

  if (status === 'signed-in') return <GoTo href={search.redirect ?? '/'} />;

  if (!api) {
    return (
      <AuthLayout title={t('auth.signIn.title')}>
        <ErrorState
          title={t('auth.unconfigured.title')}
          description={t('auth.unconfigured.body')}
        />
      </AuthLayout>
    );
  }

  async function run(work: () => Promise<{ error: { code?: string | undefined } | null }>) {
    setBusy(true);
    setError(null);
    try {
      const { error: failure } = await work();
      if (failure) setError(t(authErrorKey(failure)));
      return !failure;
    } catch {
      setError(t('auth.errors.generic'));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function signIn(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!api) return;
    void run(() => api.signInWithPassword({ email, password }));
  }

  function sendMagicLink() {
    if (!api) return;
    if (!email) {
      setError(t('auth.errors.emailFirst'));
      return;
    }
    void run(() =>
      api.signInWithOtp({
        email,
        options: { emailRedirectTo: returnUrl(search.redirect), shouldCreateUser: false },
      }),
    ).then((ok) => {
      if (ok) setSent('magic-link');
    });
  }

  function signInWithGoogle() {
    if (!api) return;
    void run(() =>
      api.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: returnUrl(search.redirect) },
      }),
    );
  }

  if (demoSignInEnabled()) {
    return (
      <AuthLayout title={t('auth.signIn.title')}>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">{t('auth.demo.body')}</p>
          {DEMO_USERS.map((user) => (
            <Button
              key={user.email}
              type="button"
              variant={user.role === 'agencyOwner' ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => {
                void run(() => api.signInWithPassword({ email: user.email, password: 'demo' }));
              }}
            >
              {t(`auth.demo.as.${user.role}`)}
            </Button>
          ))}
          {error ? (
            <p role="alert" className="text-sm font-medium text-ink">
              {error}
            </p>
          ) : null}
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t('auth.signIn.title')}>
      {sent ? (
        <Notice
          title={t('auth.magicLink.sentTitle')}
          body={t('auth.magicLink.sentBody', { email })}
        />
      ) : (
        <>
          <form className="flex flex-col gap-4" onSubmit={signIn} noValidate>
            <TextField
              label={t('auth.email')}
              type="email"
              autoComplete="email"
              dir="ltr"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
            <TextField
              label={t('auth.password')}
              type="password"
              autoComplete="current-password"
              dir="ltr"
              required
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
            {error ? (
              <p role="alert" className="text-sm font-medium text-ink">
                {error}
              </p>
            ) : null}
            <Button type="submit" variant="primary" disabled={busy}>
              {t('auth.signIn.submit')}
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={sendMagicLink}>
              {t('auth.magicLink.send')}
            </Button>
          </form>
          <OrDivider />
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={busy}
            onClick={signInWithGoogle}
          >
            {t('auth.google')}
          </Button>
        </>
      )}
      <p className="mt-6 text-center text-sm text-muted">
        {t('auth.signIn.noAccount')}{' '}
        <Link
          to="/sign-up"
          search={search}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {t('auth.signUp.link')}
        </Link>
      </p>
    </AuthLayout>
  );
}
