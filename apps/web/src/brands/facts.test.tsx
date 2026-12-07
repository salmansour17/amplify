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

/** Opens the brand brain on its Facts tab. */
async function openFacts(language: 'ar' | 'en' = 'en') {
  await renderAt('/brand', language);
  await userEvent
    .setup()
    .click(await screen.findByRole('tab', { name: language === 'en' ? 'Facts' : 'الحقائق' }));
}

const brand = BRANDS[0]?.id ?? '';
const base = `/api/orgs/${AGENCY.id}/brands/${brand}`;
const hours = {
  id: 'f1',
  brandId: brand,
  claim: 'Opening hours',
  value: '8:00 to 22:00',
  unit: null,
  source: 'team',
  sourceDetail: null,
  verifiedAt: '2026-12-01T00:00:00.000Z',
  expiresAt: '2027-03-01T00:00:00.000Z',
  status: 'verified',
};
const price = {
  ...hours,
  id: 'f2',
  claim: 'Price of a flat white',
  value: '2.5',
  unit: 'JOD',
  source: 'website',
  expiresAt: '2026-12-01T00:00:00.000Z',
  status: 'expired',
};

describe('facts ledger on the brand brain page (P1-02)', () => {
  it('asks about an expired fact, and "still true" confirms it', async () => {
    const user = userEvent.setup();
    let questions = [{ reason: 'expired', fact: price }];
    const calls = agencyOwnerApi({
      [`GET ${base}/facts`]: { status: 200, body: [hours, price] },
      [`GET ${base}/questions`]: () => ({ status: 200, body: questions }),
      [`POST ${base}/facts/f2/confirm`]: () => {
        questions = [];
        return { status: 200, body: { ...price, status: 'verified' } };
      },
    });
    await openFacts();
    const question = (
      await screen.findByText(/Is this still right\? Price of a flat white:/)
    ).closest('li');
    if (!question) throw new Error('No question');
    expect(within(question).getByText('2.5 JOD')).toBeDefined();
    await user.click(within(question).getByRole('button', { name: 'Still true' }));
    expect(
      await screen.findByText('Nothing to answer. Every fact is checked and current.'),
    ).toBeDefined();
    expect(calls.some((call) => call.method === 'POST' && call.path.endsWith('/f2/confirm'))).toBe(
      true,
    );
  });

  it('adds a fact with its unit and source', async () => {
    const user = userEvent.setup();
    const calls = agencyOwnerApi({
      [`GET ${base}/facts`]: { status: 200, body: [] },
      [`GET ${base}/questions`]: { status: 200, body: [] },
      [`POST ${base}/facts`]: { status: 201, body: hours },
    });
    await openFacts();
    await user.click(await screen.findByRole('button', { name: 'Add fact' }));
    expect(screen.getAllByText('This is needed.').length).toBe(2);
    await user.type(screen.getByRole('textbox', { name: /What it is/ }), 'Branches');
    await user.type(screen.getByRole('textbox', { name: 'Value' }), '2');
    await user.type(screen.getByRole('textbox', { name: /Where it comes from/ }), 'Owner');
    await user.click(screen.getByRole('button', { name: 'Add fact' }));
    await vi.waitFor(() => {
      expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
        claim: 'Branches',
        value: '2',
        sourceDetail: 'Owner',
      });
    });
  });

  it('tells a reviewer how many facts wait, without the answer buttons', async () => {
    agencyOwnerApi(
      {
        [`GET ${base}/facts`]: { status: 200, body: [price] },
        [`GET ${base}/questions`]: { status: 200, body: [{ reason: 'expired', fact: price }] },
      },
      'reviewer',
    );
    await openFacts();
    expect(await screen.findByText('Facts waiting for an answer from an editor: 1')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Still true' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add fact' })).toBeNull();
  });

  it('works in Arabic, right to left', async () => {
    agencyOwnerApi({
      [`GET ${base}/facts`]: { status: 200, body: [hours] },
      [`GET ${base}/questions`]: { status: 200, body: [] },
    });
    await openFacts('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(await screen.findByRole('heading', { level: 2, name: 'الحقائق' })).toBeDefined();
    expect(await screen.findByText('مؤكدة')).toBeDefined();
  });
});
