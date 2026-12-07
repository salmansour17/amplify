import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AGENCY, BRANDS, agencyOwnerApi, fakeApi } from '../api/fakeApi.ts';
import { AuthProvider } from '../auth/AuthProvider.tsx';
import { fakeAuth, testSession } from '../auth/fakeAuth.ts';
import i18n from '../i18n.ts';
import { createAppRouter } from '../router.tsx';

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
  Object.defineProperties(Element.prototype, {
    hasPointerCapture: { value: () => false, configurable: true },
    releasePointerCapture: { value: () => undefined, configurable: true },
    scrollIntoView: { value: () => undefined, configurable: true },
  });
});

beforeEach(() => {
  localStorage.clear();
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await i18n.changeLanguage('ar');
});

async function renderAt(path: string, language: 'ar' | 'en' = 'en') {
  await act(async () => {
    await i18n.changeLanguage(language);
  });
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  await act(async () => {
    render(
      <AuthProvider api={fakeAuth(testSession()).api}>
        <RouterProvider router={router} />
      </AuthProvider>,
    );
    await router.load();
  });
  return router;
}

const brandsPath = `/api/orgs/${AGENCY.id}/brands`;

describe('brands page (P1-01)', () => {
  it('lists the brands and moves the agency user to another one', async () => {
    const user = userEvent.setup();
    agencyOwnerApi();
    await renderAt('/brands');
    expect(screen.getByRole('heading', { level: 1, name: 'Brands' })).toBeDefined();
    const cafe = (await screen.findByText('Example café')).closest('li');
    if (!cafe) throw new Error('No row');
    await user.click(within(cafe).getByRole('button', { name: 'Work on this brand' }));
    expect(within(cafe).getByText('Current')).toBeDefined();
    expect(
      screen.getByPlaceholderText('Ask your co-founder anything about Example café'),
    ).toBeDefined();
  });

  it('adds a brand and switches to it', async () => {
    const user = userEvent.setup();
    const added = {
      id: '019aee00-0000-7000-8000-000000000199',
      name: 'Client C',
      locale: 'ar',
      website: 'https://client-c.example',
      archived: false,
    };
    let list: unknown[] = BRANDS;
    const calls = agencyOwnerApi({
      [`GET ${brandsPath}?archived=true`]: () => ({ status: 200, body: list }),
      [`POST ${brandsPath}`]: () => {
        list = [...BRANDS, added];
        return { status: 201, body: added };
      },
    });
    await renderAt('/brands');
    await screen.findByRole('button', { name: 'Work on this brand' });
    await user.type(screen.getByRole('textbox', { name: 'Brand name' }), 'Client C');
    await user.type(screen.getByLabelText(/Website/), 'https://client-c.example');
    await user.click(screen.getByRole('button', { name: 'Add brand' }));
    expect(
      await screen.findByPlaceholderText('Ask your co-founder anything about Client C'),
    ).toBeDefined();
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      name: 'Client C',
      website: 'https://client-c.example',
    });
  });

  it('explains the one-brand limit of a business account', async () => {
    const user = userEvent.setup();
    agencyOwnerApi({
      [`POST ${brandsPath}`]: { status: 409, body: { code: 'brand_limit' } },
    });
    await renderAt('/brands');
    await screen.findByRole('button', { name: 'Work on this brand' });
    await user.type(screen.getByRole('textbox', { name: 'Brand name' }), 'Second');
    await user.click(screen.getByRole('button', { name: 'Add brand' }));
    expect(
      await screen.findByText(
        'A business account has one brand. An agency account holds one per client.',
      ),
    ).toBeDefined();
  });

  it('shows a reviewer the brands without the buttons that change them', async () => {
    agencyOwnerApi({}, 'reviewer');
    await renderAt('/brands');
    await screen.findByRole('button', { name: 'Work on this brand' });
    expect(screen.queryByRole('button', { name: 'Rename' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Archive' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Brand name' })).toBeNull();
  });

  it('works in Arabic, right to left', async () => {
    agencyOwnerApi();
    await renderAt('/brands', 'ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('heading', { level: 1, name: 'العلامات التجارية' })).toBeDefined();
    expect(await screen.findByRole('button', { name: 'إضافة العلامة' })).toBeDefined();
  });
});

describe('a person with no organisation yet', () => {
  it('creates one and becomes its owner', async () => {
    const user = userEvent.setup();
    let organizations: unknown[] = [];
    const calls = fakeApi({
      'GET /api/me': () => ({
        status: 200,
        body: { id: 'u', email: 'new@example.test', name: null, locale: 'en', organizations },
      }),
      'POST /api/orgs': () => {
        organizations = [{ ...AGENCY, role: 'owner' }];
        return { status: 201, body: { id: AGENCY.id } };
      },
      [`GET ${brandsPath}?archived=true`]: { status: 200, body: [] },
    });
    await renderAt('/');
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Demo agency');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByRole('link', { name: 'Add your first brand' })).toBeDefined();
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      name: 'Demo agency',
      kind: 'business',
      locale: 'en',
    });
  });
});
