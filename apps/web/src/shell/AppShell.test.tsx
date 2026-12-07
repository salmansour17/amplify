import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AGENCY, BRANDS, agencyOwnerApi } from '../api/fakeApi.ts';
import { AuthProvider } from '../auth/AuthProvider.tsx';
import { fakeAuth, testSession } from '../auth/fakeAuth.ts';
import i18n from '../i18n.ts';
import { createAppRouter } from '../router.tsx';
import { NAV, navItemFor } from './nav.ts';

beforeAll(() => {
  // jsdom lacks these browser APIs, which Radix positioning and pointer handling call.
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
  agencyOwnerApi();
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

/** The sidebar navigation, which jsdom renders even though CSS hides it below 1024px. */
const sidebarNav = () => screen.getAllByRole('navigation', { name: 'Main navigation' })[0];

describe('navItemFor', () => {
  it('matches paths with or without a trailing slash', () => {
    expect(navItemFor('/')?.id).toBe('today');
    expect(navItemFor('/calendar/')?.id).toBe('calendar');
    expect(navItemFor('/nowhere')).toBeUndefined();
  });
});

describe('AppShell', () => {
  it('shows every section in the sidebar and marks the current one', async () => {
    await renderAt('/strategy');
    const nav = sidebarNav();
    if (!nav) throw new Error('No navigation');
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Today',
      'Strategy',
      'Cycles',
      'Calendar',
      'Approvals',
      'Brand brain',
      'Analytics',
    ]);
    expect(within(nav).getByRole('link', { name: 'Strategy' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(
      within(nav).getByRole('link', { name: 'Today' }).getAttribute('aria-current'),
    ).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Strategy' })).toBeDefined();
    expect(document.title).toBe('Strategy | amplify');
  });

  it('moves between sections from the keyboard', async () => {
    const user = userEvent.setup();
    const router = await renderAt('/');
    const nav = sidebarNav();
    if (!nav) throw new Error('No navigation');
    within(nav).getByRole('link', { name: 'Analytics' }).focus();
    await user.keyboard('{Enter}');
    expect(router.state.location.pathname).toBe('/analytics');
    expect(screen.getByRole('heading', { level: 1, name: 'Analytics' })).toBeDefined();
    expect(screen.getByText('This page arrives in phase 6 of the roadmap.')).toBeDefined();
  });

  it('opens the menu drawer on small screens and closes it after choosing a section', async () => {
    const user = userEvent.setup();
    const router = await renderAt('/');
    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const drawer = await screen.findByRole('dialog', { name: 'Main navigation' });
    await user.click(within(drawer).getByRole('link', { name: 'Approvals' }));
    expect(router.state.location.pathname).toBe('/approvals');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('switches brand, and the chat line follows it', async () => {
    const user = userEvent.setup();
    await renderAt('/');
    expect(
      await screen.findByPlaceholderText('Ask your co-founder anything about Balesh'),
    ).toBeDefined();
    const [switcher] = screen.getAllByRole('combobox', { name: 'Brand' });
    if (!switcher) throw new Error('No brand switcher');
    switcher.focus();
    await user.keyboard('{Enter}');
    await user.click(await screen.findByRole('option', { name: 'Example café' }));
    expect(
      screen.getByPlaceholderText('Ask your co-founder anything about Example café'),
    ).toBeDefined();
    // The choice is remembered on this device for the organisation.
    expect(localStorage.getItem('amplify.brand.019aee00-0000-7000-8000-000000000001')).toBe(
      '019aee00-0000-7000-8000-000000000102',
    );
  });

  it('asks the co-founder and shows the answer with links to pages (P4-02)', async () => {
    const user = userEvent.setup();
    const calls = agencyOwnerApi({
      [`POST /api/orgs/${AGENCY.id}/brands/${BRANDS[0]?.id ?? ''}/chat`]: {
        status: 200,
        body: {
          answer: 'Next month needs a plan first.',
          links: ['strategy'],
          source: 'claude',
          findings: [],
        },
      },
    });
    const router = await renderAt('/');
    const box = await screen.findByPlaceholderText('Ask your co-founder anything about Balesh');
    await user.type(box, 'What should I do next?{Enter}');
    expect(await screen.findByText('Next month needs a plan first.')).toBeDefined();
    expect(screen.getByText('What should I do next?')).toBeDefined();
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      messages: [{ role: 'user', content: 'What should I do next?' }],
    });
    await user.click(screen.getByRole('button', { name: 'Strategy' }));
    expect(router.state.location.pathname).toBe('/strategy');
  });

  it('has a skip link to the page content', async () => {
    await renderAt('/');
    expect(screen.getByRole('link', { name: 'Skip to content' }).getAttribute('href')).toBe(
      '#main',
    );
    expect(document.getElementById('main')).not.toBeNull();
  });

  it('shows a way back for an unknown address', async () => {
    await renderAt('/nowhere');
    expect(screen.getByText('Page not found', { selector: 'h3' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Go to Today' }).getAttribute('href')).toBe('/');
  });

  it('works in Arabic, right to left', async () => {
    await renderAt('/cycles', 'ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('heading', { level: 1, name: 'الدورات' })).toBeDefined();
    expect(screen.getAllByRole('navigation', { name: 'التنقل الرئيسي' }).length).toBeGreaterThan(0);
  });

  it('has a route for every sidebar section', async () => {
    for (const item of NAV) {
      cleanup();
      await renderAt(item.path);
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(i18n.t(`nav.${item.id}`));
    }
  });
});
