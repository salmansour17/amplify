import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { act, cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n.ts';
import { createAppRouter } from '../router.tsx';
import { AuthProvider } from './AuthProvider.tsx';
import { createDemoAuthApi, demoSignInEnabled } from './demo.ts';

// Demo sign-in (ADR 17): one click per seeded demo user, nobody else, only when asked for.

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  await i18n.changeLanguage('ar');
});

describe('demo auth api', () => {
  it('signs in a demo user, keeps the session and signs out', async () => {
    const api = createDemoAuthApi(window.localStorage);
    const { data } = await api.signInWithPassword({ email: 'Owner@Agency.example', password: 'x' });
    expect(data.session?.access_token).toBe('demo:owner@agency.example');
    const again = await createDemoAuthApi(window.localStorage).getSession();
    expect(again.data.session?.access_token).toBe('demo:owner@agency.example');
    await api.signOut();
    expect((await api.getSession()).data.session).toBeNull();
  });

  it('refuses any email that is not a demo one', async () => {
    const api = createDemoAuthApi(window.localStorage);
    const { error } = await api.signInWithPassword({ email: 'me@gmail.com', password: 'x' });
    expect(error?.code).toBe('invalid_credentials');
    expect((await api.getSession()).data.session).toBeNull();
  });

  it('is on only when asked for and without Supabase', () => {
    expect(demoSignInEnabled({ VITE_DEMO_SIGN_IN: 'true' } as ImportMetaEnv)).toBe(true);
    expect(demoSignInEnabled({} as ImportMetaEnv)).toBe(false);
    expect(
      demoSignInEnabled({
        VITE_DEMO_SIGN_IN: 'true',
        VITE_SUPABASE_URL: 'https://x.supabase.co',
      } as ImportMetaEnv),
    ).toBe(false);
  });
});

describe('demo sign-in page', () => {
  it('signs in as the agency owner in one click', async () => {
    vi.stubEnv('VITE_DEMO_SIGN_IN', 'true');
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('[]', { status: 200 })));
    await act(async () => {
      await i18n.changeLanguage('en');
    });
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/sign-in'] }));
    await act(async () => {
      render(
        <AuthProvider api={createDemoAuthApi(window.localStorage)}>
          <RouterProvider router={router} />
        </AuthProvider>,
      );
      await router.load();
    });
    expect(screen.queryByLabelText('Password')).toBeNull();
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Agency owner' }));
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });
});
