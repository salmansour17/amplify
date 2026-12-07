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
const sections = (statuses: Record<string, string>) =>
  ['basics', 'facts', 'audiences', 'voice', 'guardrails', 'visual', 'competitors'].map(
    (section) => ({
      section,
      filled: statuses[section] !== 'empty',
      status: statuses[section] ?? 'empty',
      confirmedAt: null,
    }),
  );

describe('brand brain review (P1-08)', () => {
  it('opens on the score, and the owner confirms a section', async () => {
    const user = userEvent.setup();
    const calls = agencyOwnerApi({
      [`GET ${base}/review`]: {
        status: 200,
        body: { score: 21, sections: sections({ voice: 'unconfirmed', audiences: 'changed' }) },
      },
      [`POST ${base}/review/voice/confirm`]: {
        status: 200,
        body: { score: 29, sections: sections({ voice: 'confirmed', audiences: 'changed' }) },
      },
    });
    await renderAt('/brand');
    const bar = await screen.findByRole('progressbar', { name: 'Completeness' });
    expect(bar.getAttribute('aria-valuenow')).toBe('21');
    const voice = screen.getByRole('heading', { name: 'Voice' }).closest('li');
    if (!voice) throw new Error('No voice section');
    expect(within(voice).getByText('Not confirmed')).toBeDefined();
    expect(screen.getByText('Changed since confirmed')).toBeDefined();
    await user.click(within(voice).getByRole('button', { name: 'Confirm' }));
    expect(await within(voice).findByText('Confirmed')).toBeDefined();
    expect(bar.getAttribute('aria-valuenow')).toBe('29');
    expect(calls.some((call) => call.path.endsWith('/review/voice/confirm'))).toBe(true);
  });

  it('takes "Edit" to the tab where the section is changed', async () => {
    const user = userEvent.setup();
    agencyOwnerApi({
      [`GET ${base}/review`]: { status: 200, body: { score: 0, sections: sections({}) } },
      [`GET ${base}/kit`]: {
        status: 200,
        body: {
          voice: null,
          voiceDo: [],
          voiceDont: [],
          bannedPhrases: [],
          rules: [],
          hashtagLimit: null,
          colors: [],
          fonts: [],
          imageStyle: null,
          competitors: [],
        },
      },
    });
    await renderAt('/brand');
    const guardrails = (await screen.findByRole('heading', { name: 'Guardrails' })).closest('li');
    if (!guardrails) throw new Error('No guardrails section');
    await user.click(within(guardrails).getByRole('button', { name: 'Edit' }));
    expect(
      await screen.findByRole('textbox', { name: 'Words and phrases never to use' }),
    ).toBeDefined();
  });

  it('lets an editor see the review but not confirm, and works in Arabic', async () => {
    agencyOwnerApi(
      {
        [`GET ${base}/review`]: {
          status: 200,
          body: { score: 50, sections: sections({ voice: 'unconfirmed' }) },
        },
      },
      'editor',
    );
    await renderAt('/brand', 'ar');
    expect(await screen.findByText('50٪')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'تأكيد' })).toBeNull();
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('reads a website and adds only the ticked facts and audiences (P1-06)', async () => {
    const user = userEvent.setup();
    const calls = agencyOwnerApi({
      [`GET ${base}/review`]: { status: 200, body: { score: 0, sections: sections({}) } },
      [`POST ${base}/onboarding/read`]: {
        status: 200,
        body: {
          url: 'https://example.com',
          facts: [
            {
              claim: 'Opening hours',
              value: '08:00 to 23:00',
              unit: null,
              sourceUrl: 'https://example.com/contact',
            },
            { claim: 'Rating', value: '4.9', unit: null, sourceUrl: 'https://reviews.example/x' },
          ],
          audiences: [
            {
              name: 'Students',
              language: 'ar',
              dialect: 'ar-JO',
              register: 'casual',
              platforms: ['instagram'],
              toneNotes: '',
            },
          ],
          voice: 'Warm and plain.',
          findings: [
            { rule: 'source_off_site', path: 'facts.1', detail: 'https://reviews.example/x' },
          ],
        },
      },
      [`POST ${base}/onboarding/accept`]: { status: 200, body: { facts: [], audiences: [] } },
    });
    await renderAt('/brand');
    await user.click(await screen.findByRole('tab', { name: 'From website' }));
    await user.type(screen.getByRole('textbox', { name: 'Website address' }), 'example.com');
    await user.click(screen.getByRole('button', { name: 'Read the website' }));
    const flagged = await screen.findByRole('checkbox', { name: 'Add Rating' });
    expect((flagged as HTMLInputElement).checked).toBe(false);
    expect(screen.getByText('From another website, check it first')).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Add the ticked items (2)' }));
    expect(await screen.findByText('Added. Confirm the new facts on the Facts tab.')).toBeDefined();
    const read = calls.find((call) => call.path.endsWith('/onboarding/read'));
    expect(read?.body).toEqual({ url: 'https://example.com' });
    const accept = calls.find((call) => call.path.endsWith('/onboarding/accept'));
    expect(accept?.body).toMatchObject({
      facts: [{ claim: 'Opening hours' }],
      audiences: [{ name: 'Students' }],
    });
  });
});
