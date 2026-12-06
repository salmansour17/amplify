import { Button, ErrorState, TextField } from '@amplify/ui';
import { Link, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthLayout, Notice, OrDivider } from './AuthLayout.tsx';
import { useAuth } from './AuthProvider.tsx';
import { authErrorKey } from './errors.ts';
import { GoTo } from './redirect.tsx';
import { returnUrl } from './supabase.ts';

/** Create an account with email and password (confirmed by email), or with Google (P0-14). */
export function SignUpPage() {
  const { t } = useTranslation();
  const { status, api } = useAuth();
  const search = useSearch({ from: '/sign-up' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);

  if (status === 'signed-in') return <GoTo href={search.redirect ?? '/'} />;

  if (!api) {
    return (
      <AuthLayout title={t('auth.signUp.title')}>
        <ErrorState
          title={t('auth.unconfigured.title')}
          description={t('auth.unconfigured.body')}
        />
      </AuthLayout>
    );
  }

  function signUp(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!api) return;
    setBusy(true);
    setError(null);
    api
      .signUp({ email, password, options: { emailRedirectTo: returnUrl(search.redirect) } })
      .then(({ data, error: failure }) => {
        if (failure) setError(t(authErrorKey(failure)));
        // With email confirmation on, there is no session until the link is opened.
        else if (!data.session) setConfirmSent(true);
      })
      .catch(() => {
        setError(t('auth.errors.generic'));
      })
      .finally(() => {
        setBusy(false);
      });
  }

  function signUpWithGoogle() {
    if (!api) return;
    setError(null);
    api
      .signInWithOAuth({ provider: 'google', options: { redirectTo: returnUrl(search.redirect) } })
      .then(({ error: failure }) => {
        if (failure) setError(t(authErrorKey(failure)));
      })
      .catch(() => {
        setError(t('auth.errors.generic'));
      });
  }

  return (
    <AuthLayout title={t('auth.signUp.title')}>
      {confirmSent ? (
        <Notice title={t('auth.signUp.sentTitle')} body={t('auth.signUp.sentBody', { email })} />
      ) : (
        <>
          <form className="flex flex-col gap-4" onSubmit={signUp} noValidate>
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
              autoComplete="new-password"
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
              {t('auth.signUp.submit')}
            </Button>
          </form>
          <OrDivider />
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={busy}
            onClick={signUpWithGoogle}
          >
            {t('auth.google')}
          </Button>
        </>
      )}
      <p className="mt-6 text-center text-sm text-muted">
        {t('auth.signUp.haveAccount')}{' '}
        <Link
          to="/sign-in"
          search={search}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {t('auth.signIn.link')}
        </Link>
      </p>
    </AuthLayout>
  );
}
