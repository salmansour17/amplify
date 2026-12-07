import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { act, cleanup, render, screen } from '@testing-library/react';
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
const kit = {
  voice: 'Warm and brief.',
  voiceDo: ['Short sentences'],
  voiceDont: [],
  bannedPhrases: ['cheap'],
  rules: [],
  hashtagLimit: 3,
  colors: ['#6B3F2A'],
  fonts: [],
  imageStyle: null,
  competitors: [],
};
const facts = {
  [`GET ${base}/facts`]: { status: 200, body: [] },
  [`GET ${base}/questions`]: { status: 200, body: [] },
};

async function openTab(name: string, language: 'ar' | 'en' = 'en') {
  const user = userEvent.setup();
  await renderAt('/brand', language);
  await user.click(await screen.findByRole('tab', { name }));
  return user;
}

describe('brand kit on the brand brain page (P1-04)', () => {
  it('saves the voice, banned phrases, colours and competitors', async () => {
    const calls = agencyOwnerApi({
      ...facts,
      [`GET ${base}/kit`]: { status: 200, body: kit },
      [`PUT ${base}/kit`]: (body) => ({ status: 200, body }),
    });
    const user = await openTab('Voice and rules');
    const banned = await screen.findByRole('textbox', { name: 'Words and phrases never to use' });
    expect((banned as HTMLTextAreaElement).value).toBe('cheap');
    await user.type(banned, '{Enter}best in town{Enter}');
    await user.click(screen.getByRole('button', { name: 'Add a competitor' }));
    await user.type(screen.getByRole('textbox', { name: 'Competitor 1' }), 'Other café');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved. Agents use this from their next run.')).toBeDefined();
    expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({
      ...kit,
      bannedPhrases: ['cheap', 'best in town'],
      competitors: [{ name: 'Other café', website: null, notes: null }],
    });
  });

  it('explains a colour it cannot read, and sends nothing', async () => {
    const calls = agencyOwnerApi({ ...facts, [`GET ${base}/kit`]: { status: 200, body: kit } });
    const user = await openTab('Voice and rules');
    const colors = await screen.findByRole('textbox', { name: 'Brand colours' });
    await user.type(colors, '{Enter}brown');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      screen.getByText('Write each colour as # and six letters or digits, at most 8 colours.'),
    ).toBeDefined();
    expect(calls.some((call) => call.method === 'PUT')).toBe(false);
  });

  it('lets a reviewer read the kit without saving', async () => {
    agencyOwnerApi({ ...facts, [`GET ${base}/kit`]: { status: 200, body: kit } }, 'reviewer');
    await openTab('Voice and rules');
    const voice = await screen.findByRole('textbox', { name: 'How the brand sounds' });
    expect(voice.matches(':disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('shows the exact text the agents read', async () => {
    agencyOwnerApi({
      ...facts,
      [`GET ${base}/context`]: { status: 200, body: { text: 'You are working for the brand' } },
    });
    await openTab('What agents see');
    expect(await screen.findByText('You are working for the brand')).toBeDefined();
  });

  it('works in Arabic', async () => {
    agencyOwnerApi({ ...facts, [`GET ${base}/kit`]: { status: 200, body: kit } });
    await openTab('الصوت والقواعد', 'ar');
    expect(await screen.findByRole('textbox', { name: 'كيف تبدو العلامة' })).toBeDefined();
    expect(document.documentElement.dir).toBe('rtl');
  });
});
