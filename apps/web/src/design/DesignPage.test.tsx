import { UiProvider } from '@amplify/ui';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../i18n.ts';
import ar from '../locales/ar.json';
import en from '../locales/en.json';
import { DesignPage, SECTIONS } from './DesignPage.tsx';

// jsdom lacks ResizeObserver, which Radix positioning calls.
globalThis.ResizeObserver = class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

function keysOf(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keysOf(child, prefix ? `${prefix}.${key}` : key),
  );
}

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage('ar');
});

describe('translations', () => {
  it('Arabic and English have exactly the same keys', () => {
    expect(keysOf(ar).sort()).toEqual(keysOf(en).sort());
  });
});

describe('DesignPage', () => {
  it.each(['ar', 'en'] as const)('shows a demo for every component in %s', async (language) => {
    await act(async () => {
      await i18n.changeLanguage(language);
    });
    render(
      <UiProvider
        dir={language === 'ar' ? 'rtl' : 'ltr'}
        labels={{ notifications: 'n', dismiss: 'd' }}
      >
        <DesignPage />
      </UiProvider>,
    );
    for (const id of SECTIONS) {
      const title = i18n.t(`design.${id}.title`);
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeDefined();
    }
    expect(SECTIONS).toHaveLength(12);
  });
});
