import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, directionOf, isLocale } from './locale.js';

describe('locale', () => {
  it('accepts only supported locales', () => {
    expect(isLocale('ar')).toBe(true);
    expect(isLocale('en')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it('defaults to Arabic, right to left', () => {
    expect(DEFAULT_LOCALE).toBe('ar');
    expect(directionOf('ar')).toBe('rtl');
    expect(directionOf('en')).toBe('ltr');
  });
});
