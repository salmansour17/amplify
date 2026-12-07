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
const base = `/api/orgs/${AGENCY.id}/brands/${brand}/plans`;

const plan = (status: 'draft' | 'approved', findings: unknown[] = []) => ({
  id: 'p1',
  month: '2026-12',
  status,
  source: 'demo',
  findings,
  approvedAt: null,
  updatedAt: '2026-12-07T10:00:00Z',
  plan: {
    summary: 'A steady month.',
    goals: [{ goal: 'Be seen', kpi: 'Reach per post', target: null }],
    pillars: [{ name: 'For students', description: 'Short posts', audiences: ['Students'] }],
    channels: [{ platform: 'instagram', role: 'Main channel', postsPerWeek: 3 }],
    keyDates: [
      {
        date: '2026-12-25',
        name: 'Christmas Day',
        angle: 'A moment to post',
        source: 'https://en.wikipedia.org/wiki/Christmas',
      },
    ],
    dataRequests: ['What reach did you get last month?'],
  },
});

describe('strategy screen (P1-10)', () => {
  it('has the strategist write a plan, then the owner approves it', async () => {
    const user = userEvent.setup();
    const calls = agencyOwnerApi({
      [`GET ${base}`]: { status: 200, body: { month: '2026-12', plan: null } },
      [`POST ${base}/2026-12/write`]: { status: 200, body: plan('draft') },
      [`POST ${base}/2026-12/approve`]: { status: 200, body: plan('approved') },
    });
    await renderAt('/strategy');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Plan for December 2026' }),
    ).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Write the plan' }));
    expect(await screen.findByText('A steady month.')).toBeDefined();
    expect(screen.getByText('Target waits for a figure')).toBeDefined();
    expect(screen.getByText('The plan passed every guardrail check.')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Source' }).getAttribute('href')).toBe(
      'https://en.wikipedia.org/wiki/Christmas',
    );
    expect(screen.getByText('Demo plan')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Approve the plan' }));
    expect(await screen.findByText('Approved')).toBeDefined();
    expect(calls.map((call) => `${call.method} ${call.path}`)).toContain(
      `POST ${base}/2026-12/approve`,
    );
  });

  it('shows guardrail findings, and an editor cannot approve', async () => {
    agencyOwnerApi(
      {
        [`GET ${base}`]: {
          status: 200,
          body: {
            month: '2026-12',
            plan: plan('draft', [{ rule: 'unsourced_date', path: 'keyDates.0', detail: 'Market' }]),
          },
        },
      },
      'editor',
    );
    await renderAt('/strategy');
    expect(await screen.findByRole('alert')).toBeDefined();
    expect(screen.getByText('A key date has no source:')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Approve the plan' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDefined();
  });

  it('edits the goals and sends the whole plan back', async () => {
    const user = userEvent.setup();
    const calls = agencyOwnerApi({
      [`GET ${base}`]: { status: 200, body: { month: '2026-12', plan: plan('draft') } },
      [`PATCH ${base}/2026-12`]: (body) => ({
        status: 200,
        body: { ...plan('draft'), plan: body },
      }),
    });
    await renderAt('/strategy');
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    await user.clear(screen.getByLabelText('Goal'));
    await user.type(screen.getByLabelText('Goal'), 'Be known');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Be known')).toBeDefined();
    const sent = calls.find((call) => call.method === 'PATCH')?.body as {
      goals: { goal: string }[];
      channels: unknown[];
    };
    expect(sent.goals[0]?.goal).toBe('Be known');
    expect(sent.channels).toHaveLength(1);
  });

  it('reads in Arabic', async () => {
    agencyOwnerApi({
      [`GET ${base}`]: { status: 200, body: { month: '2026-12', plan: null } },
    });
    await renderAt('/strategy', 'ar');
    expect(await screen.findByRole('button', { name: 'اكتب الخطة' })).toBeDefined();
  });
});
