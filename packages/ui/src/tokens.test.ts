// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast.js';
import { renderTailwindTheme, renderTokensCss } from './css.js';
import { COLOR_TOKENS, THEMES, colors } from './tokens.js';
import type { ColorToken } from './tokens.js';

const brandFile = fileURLToPath(new URL('../../../docs/brand/BRAND.md', import.meta.url));

/** Rows of the colour table in BRAND.md: | `token` ... | `#light` | `#dark` | */
function brandColors(): Map<string, { light: string; dark: string }> {
  const rows = new Map<string, { light: string; dark: string }>();
  const row = /^\| `([a-z-]+)`[^|]*\| `(#[0-9a-f]{6})` \| `(#[0-9a-f]{6})` \|/;
  for (const line of readFileSync(brandFile, 'utf8').split('\n')) {
    const match = row.exec(line);
    if (match) rows.set(match[1] ?? '', { light: match[2] ?? '', dark: match[3] ?? '' });
  }
  return rows;
}

describe('colour tokens', () => {
  it('match the colour table in docs/brand/BRAND.md exactly', () => {
    const fromTokens = Object.fromEntries(
      COLOR_TOKENS.map((token) => [
        token,
        { light: colors.light[token], dark: colors.dark[token] },
      ]),
    );
    expect(fromTokens).toEqual(Object.fromEntries(brandColors()));
  });
});

// WCAG 2.2 AA: 4.5 for text, 3 for focus rings and other non-text marks.
const TEXT_PAIRS: [ColorToken, ColorToken][] = [
  ...(['ink', 'muted', 'primary', 'accent-strong', 'warning-strong'] as const).flatMap((text) =>
    (['ground', 'surface', 'blush'] as const).map((back): [ColorToken, ColorToken] => [text, back]),
  ),
  ['accent-strong', 'accent-soft'],
  ['warning-strong', 'warning-soft'],
  ['on-primary', 'primary'],
  ['on-primary', 'primary-deep'],
  ['on-accent', 'accent-strong'],
];
const MARK_PAIRS: [ColorToken, ColorToken][] = [
  ['accent', 'ground'],
  ['accent', 'surface'],
  ['primary', 'surface'],
];

describe.each(THEMES)('contrast in the %s theme', (theme) => {
  it.each(TEXT_PAIRS)('%s text on %s is at least 4.5 to 1', (text, back) => {
    expect(contrastRatio(colors[theme][text], colors[theme][back])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(MARK_PAIRS)('%s marks on %s are at least 3 to 1', (mark, back) => {
    expect(contrastRatio(colors[theme][mark], colors[theme][back])).toBeGreaterThanOrEqual(3);
  });
});

describe('contrastRatio', () => {
  it('matches known values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
    expect(() => contrastRatio('red', '#ffffff')).toThrow();
  });
});

// The committed CSS must equal what the tokens generate. Regenerate with `npm run styles -w @amplify/ui`.
describe('generated stylesheets', () => {
  it('styles/tokens.css is up to date', async () => {
    await expect(renderTokensCss()).toMatchFileSnapshot('../styles/tokens.css');
  });

  it('styles/theme.css is up to date', async () => {
    await expect(renderTailwindTheme()).toMatchFileSnapshot('../styles/theme.css');
  });
});
