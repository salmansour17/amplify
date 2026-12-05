import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App.tsx';
import i18n from './i18n.ts';

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage('ar');
});

describe('App', () => {
  it('starts in Arabic, right to left', () => {
    render(<App />);
    expect(screen.getByText('شريكك المؤسّس في التسويق')).toBeDefined();
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('switches to English, left to right', async () => {
    render(<App />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'English' }));
      await Promise.resolve();
    });
    expect(screen.getByText('Your marketing co-founder')).toBeDefined();
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
  });
});
