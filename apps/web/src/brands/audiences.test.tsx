import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AGENCY, BRANDS, agencyOwnerApi } from '../api/fakeApi.ts';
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
  // The dropdowns scroll the chosen option into view; jsdom has no layout.
  Element.prototype.scrollIntoView = () => undefined;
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

const brand = BRANDS[0]?.id ?? '';
const base = `/api/orgs/${AGENCY.id}/brands/${brand}`;
const students = {
  id: 'a1',
  brandId: brand,
  name: 'University students nearby',
  language: 'ar',
  dialect: 'ar-JO',
  register: 'casual',
  platforms: ['instagram', 'tiktok'],
  toneNotes: null,
  examplePosts: [],
  archived: false,
};
const visitors = { ...students, id: 'a2', name: 'Visitors from Egypt', dialect: 'ar-EG' };
const facts = {
  [`GET ${base}/facts`]: { status: 200, body: [] },
  [`GET ${base}/questions`]: { status: 200, body: [] },
};

async function openAudiences(language: 'ar' | 'en' = 'en') {
  const user = userEvent.setup();
  await renderAt('/brand', language);
  await user.click(
    await screen.findByRole('tab', { name: language === 'en' ? 'Audiences' : 'الجماهير' }),
  );
  return user;
}

describe('audiences on the brand brain page (P1-03)', () => {
  it('shows each audience with its own dialect', async () => {
    agencyOwnerApi({
      ...facts,
      [`GET ${base}/audiences?archived=true`]: { status: 200, body: [students, visitors] },
    });
    await openAudiences();
    const card = (await screen.findByText('Visitors from Egypt')).closest('li');
    if (!card) throw new Error('No card');
    expect(within(card).getByText('Egyptian Arabic')).toBeDefined();
    const first = screen.getByText('University students nearby').closest('li');
    if (!first) throw new Error('No card');
    expect(within(first).getByText('Jordanian Arabic')).toBeDefined();
    expect(screen.getAllByText('Instagram, TikTok').length).toBe(2);
  });

  it('cannot save without a name, and sends the language with a dialect of it', async () => {
    const calls = agencyOwnerApi({
      ...facts,
      [`GET ${base}/audiences?archived=true`]: { status: 200, body: [] },
      [`POST ${base}/audiences`]: { status: 201, body: students },
    });
    const user = await openAudiences();
    await user.click(await screen.findByRole('button', { name: 'Add audience' }));
    expect(screen.getByText('This is needed.')).toBeDefined();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);

    await user.type(screen.getByRole('textbox', { name: /Who they are/ }), 'Office workers');
    // Choosing English picks an English dialect, so the pair always fits.
    screen.getByRole('combobox', { name: 'Language' }).focus();
    await user.keyboard('{Enter}');
    await user.click(await screen.findByRole('option', { name: 'English' }));
    expect(screen.getByRole('combobox', { name: 'Dialect' }).textContent).toBe('British English');
    await user.click(screen.getByRole('checkbox', { name: 'LinkedIn' }));
    await user.click(screen.getByRole('button', { name: 'Add an example post' }));
    await user.type(screen.getByRole('textbox', { name: 'Example post 1' }), 'Coffee at 8.');
    await user.click(screen.getByRole('button', { name: 'Add audience' }));
    await vi.waitFor(() => {
      expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
        name: 'Office workers',
        language: 'en',
        dialect: 'en-GB',
        register: 'neutral',
        platforms: ['linkedin'],
        toneNotes: '',
        examplePosts: ['Coffee at 8.'],
      });
    });
  });

  it('lets a reviewer read audiences without changing them', async () => {
    agencyOwnerApi(
      { ...facts, [`GET ${base}/audiences?archived=true`]: { status: 200, body: [students] } },
      'reviewer',
    );
    await openAudiences();
    expect(await screen.findByText('University students nearby')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add audience' })).toBeNull();
  });

  it('works in Arabic', async () => {
    agencyOwnerApi({
      ...facts,
      [`GET ${base}/audiences?archived=true`]: { status: 200, body: [students] },
    });
    await openAudiences('ar');
    const card = (await screen.findByText('University students nearby')).closest('li');
    if (!card) throw new Error('No card');
    expect(within(card).getByText('اللهجة الأردنية')).toBeDefined();
    expect(document.documentElement.dir).toBe('rtl');
  });
});
