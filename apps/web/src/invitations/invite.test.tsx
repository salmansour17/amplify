import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { act, cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthProvider.tsx';
import { fakeAuth, testSession } from '../auth/fakeAuth.ts';
import { safeRedirect } from '../auth/redirect.tsx';
import type { AuthApi } from '../auth/supabase.ts';
import i18n from '../i18n.ts';
import { createAppRouter } from '../router.tsx';

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await i18n.changeLanguage('ar');
});

const preview = {
  organization: { id: '019aee00-0000-7000-8000-000000000001', name: 'Demo agency' },
  role: 'editor',
  status: 'open',
  forYou: true,
};

/** Answers API calls by method and path; records each call with its headers. */
function fakeApi(
  answers: Record<string, { status: number; body?: unknown; headers?: Record<string, string> }>,
) {
  const calls: { method: string; path: string; authorization: string | null }[] = [];
  vi.stubGlobal('fetch', (input: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const headers = new Headers(init.headers);
    calls.push({ method, path: input, authorization: headers.get('authorization') });
    const answer = answers[`${method} ${input}`] ?? { status: 500 };
    return Promise.resolve(
      new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
        status: answer.status,
        headers: answer.headers ?? {},
      }),
    );
  });
  return calls;
}

async function renderAt(path: string, api: AuthApi, language: 'ar' | 'en' = 'en') {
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

describe('accepting an invitation', () => {
  it('sends a signed-out invitee to sign in, then back to the invitation', async () => {
    fakeApi({ 'GET /api/invitations/abc': { status: 200, body: preview } });
    const auth = fakeAuth(null);
    const router = await renderAt('/invite/abc', auth.api);
    await screen.findByRole('heading', { level: 1, name: 'Sign in' });
    expect(router.state.location.pathname).toBe('/sign-in');
    expect(router.state.location.search).toEqual({ redirect: '/invite/abc' });
    // A new person creates an account first; the way back goes with them.
    expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe(
      '/sign-up?redirect=%2Finvite%2Fabc',
    );

    act(() => {
      auth.setSession(testSession('invitee@agency.example'));
    });
    await screen.findByRole('button', { name: 'Accept and join' });
    expect(router.state.location.pathname).toBe('/invite/abc');
  });

  it('shows the organisation and role, and joins on Accept', async () => {
    const user = userEvent.setup();
    const calls = fakeApi({
      'GET /api/invitations/abc': { status: 200, body: preview },
      'POST /api/invitations/abc/accept': {
        status: 200,
        body: { organization: preview.organization, role: 'editor' },
      },
    });
    await renderAt('/invite/abc', fakeAuth(testSession('invitee@agency.example')).api);
    await screen.findByText('You are invited to join Demo agency on Amplify with the role Editor.');
    await user.click(screen.getByRole('button', { name: 'Accept and join' }));
    await screen.findByText('You joined Demo agency');
    expect(screen.getByText('Your role is Editor.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open Amplify' }).getAttribute('href')).toBe('/');
    expect(calls).toEqual([
      { method: 'GET', path: '/api/invitations/abc', authorization: 'Bearer test-access-token' },
      {
        method: 'POST',
        path: '/api/invitations/abc/accept',
        authorization: 'Bearer test-access-token',
      },
    ]);
  });

  it('asks someone signed in with another address to switch accounts', async () => {
    const user = userEvent.setup();
    const calls = fakeApi({
      'GET /api/invitations/abc': { status: 200, body: { ...preview, forYou: false } },
    });
    const auth = fakeAuth(testSession('someone@else.example'));
    await renderAt('/invite/abc', auth.api);
    await screen.findByText('This invitation is for another email address');
    expect(screen.getByText(/You are signed in as someone@else\.example\./)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept and join' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(auth.calls.map((call) => call.method)).toEqual(['signOut']);
    expect(calls).toHaveLength(1);
  });

  it('explains a link that does not work, or no longer does', async () => {
    fakeApi({
      'GET /api/invitations/gone': { status: 404, body: { code: 'invitation_not_found' } },
      'GET /api/invitations/old': { status: 200, body: { ...preview, status: 'expired' } },
    });
    await renderAt('/invite/gone', fakeAuth(testSession()).api);
    await screen.findByText('This invitation link does not work');
    cleanup();
    await renderAt('/invite/old', fakeAuth(testSession()).api);
    await screen.findByText('This invitation has expired');
  });

  it('gives the request id of an unexplained failure, for support (P0-21)', async () => {
    fakeApi({
      'GET /api/invitations/abc': {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
        headers: { 'x-request-id': 'req-0001-abcd' },
      },
    });
    await renderAt('/invite/abc', fakeAuth(testSession()).api);
    await screen.findByText(
      'We could not open this invitation. Try again in a moment. Reference: req-0001-abcd',
    );
  });

  it('works in Arabic, right to left', async () => {
    fakeApi({ 'GET /api/invitations/abc': { status: 200, body: preview } });
    await renderAt('/invite/abc', fakeAuth(testSession()).api, 'ar');
    await screen.findByText('أنت مدعو للانضمام إلى Demo agency على أمبليفاي بدور محرر.');
    expect(screen.getByRole('button', { name: 'اقبل وانضم' })).toBeTruthy();
    expect(document.documentElement.dir).toBe('rtl');
  });
});

describe('the way back after sign-in', () => {
  it('keeps only paths on this site', () => {
    expect(safeRedirect('/invite/abc')).toBe('/invite/abc');
    expect(safeRedirect('/cycles?brand=1')).toBe('/cycles?brand=1');
    for (const value of ['//evil.example', '/\\evil.example', 'https://evil.example', '', 3]) {
      expect(safeRedirect(value), String(value)).toBeUndefined();
    }
    expect(safeRedirect('/')).toBeUndefined();
    expect(safeRedirect('/sign-in?redirect=%2F')).toBeUndefined();
  });
});
