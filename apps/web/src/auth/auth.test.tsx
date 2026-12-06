import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { act, cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import i18n from '../i18n.ts';
import { createAppRouter } from '../router.tsx';
import { AuthProvider } from './AuthProvider.tsx';
import { fakeAuth, testSession } from './fakeAuth.ts';
import type { AuthApi } from './supabase.ts';

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
});

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage('ar');
});

async function renderAt(path: string, api: AuthApi | null, language: 'ar' | 'en' = 'en') {
  await act(async () => {
    await i18n.changeLanguage(language);
  });
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  await act(async () => {
    render(
      <AuthProvider api={api}>
        <RouterProvider router={router} />
      </AuthProvider>,
    );
    await router.load();
  });
  return router;
}

const field = (name: string) => screen.getByLabelText(name);

describe('sign-in', () => {
  it('sends a signed-out visitor from any page to sign in', async () => {
    const router = await renderAt('/calendar', fakeAuth(null).api);
    await screen.findByRole('heading', { level: 1, name: 'Sign in' });
    expect(router.state.location.pathname).toBe('/sign-in');
  });

  it('signs in with email and password, then opens Today', async () => {
    const user = userEvent.setup();
    const auth = fakeAuth(null);
    const router = await renderAt('/sign-in', auth.api);
    await user.type(field('Email'), 'owner@agency.example');
    await user.type(field('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(auth.calls).toEqual([
      {
        method: 'signInWithPassword',
        args: [{ email: 'owner@agency.example', password: 'correct horse' }],
      },
    ]);
    await act(async () => {
      auth.setSession(testSession());
      await router.load();
    });
    await screen.findByRole('heading', { level: 1, name: 'Today' });
    expect(router.state.location.pathname).toBe('/');
  });

  it('explains a wrong password in words, not a code', async () => {
    const user = userEvent.setup();
    const auth = fakeAuth(null, {
      signInWithPassword: {
        data: {},
        error: { code: 'invalid_credentials', message: 'Invalid login credentials' },
      },
    });
    await renderAt('/sign-in', auth.api);
    await user.type(field('Email'), 'owner@agency.example');
    await user.type(field('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'That email and password do not match. Check them, or use a sign-in link instead.',
    );
  });

  it('emails a magic link that returns to the app, for existing accounts only', async () => {
    const user = userEvent.setup();
    const auth = fakeAuth(null);
    await renderAt('/sign-in', auth.api);
    await user.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    expect(screen.getByRole('alert').textContent).toBe(
      'Enter your email first, then we can send the link.',
    );
    await user.type(field('Email'), 'owner@agency.example');
    await user.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    expect(auth.calls[0]).toEqual({
      method: 'signInWithOtp',
      args: [
        {
          email: 'owner@agency.example',
          options: { emailRedirectTo: `${window.location.origin}/`, shouldCreateUser: false },
        },
      ],
    });
    expect((await screen.findByRole('status')).textContent).toContain('Check your email');
  });

  it('starts Google sign-in with a return to the app', async () => {
    const user = userEvent.setup();
    const auth = fakeAuth(null);
    await renderAt('/sign-in', auth.api);
    await user.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(auth.calls).toEqual([
      {
        method: 'signInWithOAuth',
        args: [{ provider: 'google', options: { redirectTo: `${window.location.origin}/` } }],
      },
    ]);
  });

  it('says plainly when sign-in is not set up', async () => {
    await renderAt('/sign-in', null);
    expect(screen.getByText('Sign-in is not set up yet')).toBeDefined();
    expect(screen.queryByLabelText('Password')).toBeNull();
  });

  it('works in Arabic, right to left', async () => {
    await renderAt('/sign-in', fakeAuth(null).api, 'ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('heading', { level: 1, name: 'تسجيل الدخول' })).toBeDefined();
    expect(field('البريد الإلكتروني').getAttribute('dir')).toBe('ltr');
  });
});

describe('sign-up and sign-out', () => {
  it('creates an account and asks the person to confirm their email', async () => {
    const user = userEvent.setup();
    const auth = fakeAuth(null);
    await renderAt('/sign-up', auth.api);
    await user.type(field('Email'), 'new@business.example');
    await user.type(field('Password'), 'a long passphrase');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(auth.calls[0]).toEqual({
      method: 'signUp',
      args: [
        {
          email: 'new@business.example',
          password: 'a long passphrase',
          options: { emailRedirectTo: `${window.location.origin}/` },
        },
      ],
    });
    expect((await screen.findByRole('status')).textContent).toContain('new@business.example');
  });

  it('tells someone with an account to sign in instead', async () => {
    const user = userEvent.setup();
    const auth = fakeAuth(null, {
      signUp: {
        data: {},
        error: { code: 'user_already_exists', message: 'User already registered' },
      },
    });
    await renderAt('/sign-up', auth.api);
    await user.type(field('Email'), 'owner@agency.example');
    await user.type(field('Password'), 'a long passphrase');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'An account with this email already exists. Sign in instead.',
    );
  });

  it('signs out from the shell and returns to sign in', async () => {
    const user = userEvent.setup();
    const auth = fakeAuth(testSession());
    const router = await renderAt('/', auth.api);
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByRole('heading', { level: 1, name: 'Sign in' });
    expect(auth.calls.map((call) => call.method)).toEqual(['signOut']);
    expect(router.state.location.pathname).toBe('/sign-in');
  });

  it('sends a signed-in person away from the sign-in page', async () => {
    const router = await renderAt('/sign-in', fakeAuth(testSession()).api);
    await screen.findByRole('heading', { level: 1, name: 'Today' });
    expect(router.state.location.pathname).toBe('/');
  });
});
