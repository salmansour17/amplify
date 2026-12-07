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

const brand = BRANDS[0]?.id ?? '';
const base = `/api/orgs/${AGENCY.id}/brands/${brand}`;
const CYCLE = '019aee00-0000-7000-8000-00000000c001';

const idea = (n: number, recommended: boolean) => ({
  id: `019aee00-0000-7000-8000-00000000c10${String(n)}`,
  position: n,
  selected: recommended,
  idea: {
    title: `Idea ${String(n)}`,
    audience: 'Students',
    pillar: 'Daily life',
    platform: 'instagram',
    format: 'carousel',
    angle: `Angle ${String(n)}`,
  },
  review: { score: recommended ? 5 : 3, strengths: 'Fits', risks: '', recommended },
});

const post = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `019aee00-0000-7000-8000-00000000c20${String(n)}`,
  brandId: brand,
  cycleId: CYCLE,
  platform: 'instagram',
  format: 'carousel',
  caption: `Caption ${String(n)}\n\nMore text`,
  hashtags: ['#cafe'],
  slides: ['One', 'Two'],
  dataRequests: [],
  findings: [],
  status: 'draft',
  scheduledFor: null,
  ...extra,
});

const cycle = (state: string, extra: Record<string, unknown> = {}) => ({
  id: CYCLE,
  weekStart: '2026-12-13',
  state,
  source: 'demo',
  ideas: [idea(1, true), idea(2, false), idea(3, true)],
  content: [],
  ...extra,
});

describe('weekly cycles', () => {
  it('starts next week cycle and opens it', async () => {
    const user = userEvent.setup();
    agencyOwnerApi({
      [`GET ${base}/cycles`]: { status: 200, body: [] },
      [`POST ${base}/cycles`]: { status: 200, body: cycle('awaiting_idea_approval') },
      [`GET ${base}/cycles/${CYCLE}`]: { status: 200, body: cycle('awaiting_idea_approval') },
    });
    const router = await renderAt('/cycles');
    await user.click(await screen.findByRole('button', { name: "Start next week's cycle" }));
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe(`/cycles/${CYCLE}`);
    });
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Week of December 13' }),
    ).toBeDefined();
  });

  it('asks for an approved plan first', async () => {
    const user = userEvent.setup();
    agencyOwnerApi({
      [`GET ${base}/cycles`]: { status: 200, body: [] },
      [`POST ${base}/cycles`]: { status: 409, body: { code: 'no_approved_plan' } },
    });
    await renderAt('/cycles');
    await user.click(await screen.findByRole('button', { name: "Start next week's cycle" }));
    expect(await screen.findByRole('link', { name: 'Open the strategy' })).toBeDefined();
  });

  it('passes gate 1 with the chosen ideas', async () => {
    const user = userEvent.setup();
    const calls = agencyOwnerApi({
      [`GET ${base}/cycles/${CYCLE}`]: { status: 200, body: cycle('awaiting_idea_approval') },
      [`POST ${base}/cycles/${CYCLE}/ideas/approve`]: {
        status: 200,
        body: cycle('awaiting_draft_approval', {
          content: [
            post(1, {
              findings: [{ rule: 'banned_phrase', detail: 'cheap' }],
              dataRequests: ['What is new?'],
            }),
          ],
        }),
      },
    });
    await renderAt(`/cycles/${CYCLE}`);
    const second = await screen.findByRole('checkbox', { name: 'Choose: Idea 2' });
    expect((second as HTMLInputElement).checked).toBe(false);
    expect(screen.getAllByText("Critic's pick")).toHaveLength(2);
    await user.click(second);
    await user.click(screen.getByRole('button', { name: 'Approve 3 ideas and write drafts' }));
    expect(await screen.findByRole('heading', { name: 'Review the drafts' })).toBeDefined();
    const approve = calls.find((call) => call.path.endsWith('/ideas/approve'));
    expect((approve?.body as { ideaIds: string[] }).ideaIds).toHaveLength(3);
    expect(screen.getByText('Uses a banned phrase:')).toBeDefined();
    expect(screen.getByText('What is new?')).toBeDefined();
  });

  it('edits a draft and passes gate 2', async () => {
    const user = userEvent.setup();
    const calls = agencyOwnerApi({
      [`GET ${base}/cycles/${CYCLE}`]: {
        status: 200,
        body: cycle('awaiting_draft_approval', { content: [post(1)] }),
      },
      [`PATCH ${base}/cycles/${CYCLE}/content/${post(1).id}`]: (body) => ({
        status: 200,
        body: post(1, body as Record<string, unknown>),
      }),
      [`POST ${base}/cycles/${CYCLE}/drafts/approve`]: {
        status: 200,
        body: cycle('scheduled', {
          content: [post(1, { status: 'approved', scheduledFor: '2026-12-13T15:00:00Z' })],
        }),
      },
    });
    await renderAt(`/cycles/${CYCLE}`);
    await user.click(await screen.findByRole('button', { name: 'Edit caption' }));
    const field = screen.getByLabelText('Caption');
    await user.clear(field);
    await user.type(field, 'New words');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('New words')).toBeDefined();
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ caption: 'New words' });
    await user.click(screen.getByRole('button', { name: 'Approve 1 drafts and schedule them' }));
    expect(await screen.findByRole('heading', { name: 'On the calendar' })).toBeDefined();
  });

  it('lets an editor ask for new ideas but not approve', async () => {
    agencyOwnerApi(
      { [`GET ${base}/cycles/${CYCLE}`]: { status: 200, body: cycle('awaiting_idea_approval') } },
      'editor',
    );
    await renderAt(`/cycles/${CYCLE}`);
    expect(await screen.findByRole('button', { name: 'Ask for new ideas' })).toBeDefined();
    expect(screen.queryByRole('button', { name: /Approve/ })).toBeNull();
  });
});

describe('calendar and Today', () => {
  it('lists scheduled posts by day', async () => {
    agencyOwnerApi({
      [`GET ${base}/calendar`]: {
        status: 200,
        body: {
          from: '2026-12-13',
          weeks: 4,
          posts: [post(1, { status: 'approved', scheduledFor: '2026-12-14T15:00:00Z' })],
        },
      },
    });
    await renderAt('/calendar');
    expect(await screen.findByRole('heading', { name: 'Monday, December 14' })).toBeDefined();
    expect(screen.getByText('Caption 1')).toBeDefined();
  });

  it('copies a post and marks it as posted (P3-04)', async () => {
    const user = userEvent.setup();
    let posted = false;
    const calls = agencyOwnerApi({
      [`GET ${base}/calendar`]: () => ({
        status: 200,
        body: {
          from: '2026-12-13',
          weeks: 4,
          posts: [
            post(1, {
              status: posted ? 'posted' : 'approved',
              scheduledFor: '2026-12-14T15:00:00Z',
              postedAt: posted ? '2026-12-14T16:00:00Z' : null,
            }),
          ],
        },
      }),
      [`POST ${base}/content/${String(post(1).id)}/posted`]: () => {
        posted = true;
        return { status: 200, body: post(1, { status: 'posted' }) };
      },
    });
    await renderAt('/calendar');
    await user.click(await screen.findByRole('button', { name: 'Copy caption' }));
    expect(await navigator.clipboard.readText()).toBe(
      ['Caption 1', '', 'More text', '', '#cafe'].join('\n'),
    );
    await user.click(screen.getByRole('button', { name: 'Mark as posted' }));
    expect(await screen.findByText('Posted December 14')).toBeDefined();
    expect(calls.some((call) => call.method === 'POST')).toBe(true);
  });

  it('shows the approvals inbox (P3-02)', async () => {
    agencyOwnerApi({
      [`GET /api/orgs/${AGENCY.id}/approvals`]: {
        status: 200,
        body: {
          waiting: [
            {
              kind: 'drafts_to_approve',
              brandId: brand,
              brandName: 'Balesh',
              cycleId: CYCLE,
              weekStart: '2026-12-13',
              items: 4,
              flagged: 1,
            },
          ],
          toPost: [
            {
              ...post(2, { status: 'approved', scheduledFor: '2026-12-15T15:00:00Z' }),
              brandName: 'Balesh',
            },
          ],
          posted: [],
        },
      },
    });
    await renderAt('/approvals');
    expect(await screen.findByRole('heading', { name: 'Waiting for a decision: 1' })).toBeDefined();
    expect(screen.getByText('4 drafts to approve')).toBeDefined();
    expect(screen.getByText('1 flagged by the guardrails')).toBeDefined();
    expect(screen.getByText('Caption 2')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Mark as posted' })).toBeDefined();
    expect(screen.getByText('Nothing posted yet.')).toBeDefined();
  });

  it('shows the decisions waiting and opens one', async () => {
    const user = userEvent.setup();
    agencyOwnerApi({
      [`GET /api/orgs/${AGENCY.id}/today`]: {
        status: 200,
        body: {
          month: '2027-01',
          decisions: [
            { kind: 'plan_to_approve', brandId: brand, brandName: 'Balesh', month: '2027-01' },
            {
              kind: 'drafts_to_approve',
              brandId: brand,
              brandName: 'Balesh',
              cycleId: CYCLE,
              weekStart: '2026-12-13',
            },
          ],
          posts: [],
        },
      },
      [`GET ${base}/cycles/${CYCLE}`]: {
        status: 200,
        body: cycle('awaiting_draft_approval', { content: [post(1)] }),
      },
    });
    const router = await renderAt('/');
    expect(await screen.findByRole('heading', { name: 'Waiting for you: 2' })).toBeDefined();
    const item = screen.getByText("This week's drafts are ready to approve").closest('li');
    if (!item) throw new Error('No decision');
    await user.click(within(item).getByRole('button', { name: 'Open' }));
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe(`/cycles/${CYCLE}`);
    });
  });

  it('reads in Arabic', async () => {
    agencyOwnerApi({
      [`GET /api/orgs/${AGENCY.id}/today`]: {
        status: 200,
        body: { month: '2027-01', decisions: [], posts: [] },
      },
    });
    await renderAt('/', 'ar');
    expect(await screen.findByText('لا شيء بانتظارك الآن.')).toBeDefined();
  });
});
