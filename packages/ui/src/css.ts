import {
  COLOR_TOKENS,
  colors,
  fonts,
  radius,
  scrim,
  shadows,
  spacingUnit,
  typeScale,
} from './tokens.js';
import type { Theme } from './tokens.js';

const HEADER =
  '/* Generated from packages/ui/src/tokens.ts by `npm run styles -w @amplify/ui`. Do not edit. */';

const rem = (px: number): string => `${String(px / 16)}rem`;
const fontStack = (families: readonly string[]): string =>
  families.map((family) => (family.includes(' ') ? `'${family}'` : family)).join(', ');

function themeVariables(theme: Theme, indent: string): string {
  const lines = [
    `color-scheme: ${theme};`,
    ...COLOR_TOKENS.map((token) => `--amp-color-${token}: ${colors[theme][token]};`),
    `--amp-color-scrim: ${scrim[theme]};`,
    `--amp-shadow-card: ${shadows[theme].card};`,
    `--amp-shadow-raised: ${shadows[theme].raised};`,
  ];
  return lines.map((line) => indent + line).join('\n');
}

/**
 * Plain CSS variables for any consumer (the web app, slide templates, emails).
 * Light by default; dark when `data-theme="dark"` is set, or when the system is dark and no theme is set.
 */
export function renderTokensCss(): string {
  const shared = [
    `--amp-font-display: ${fontStack(fonts.display)};`,
    `--amp-font-sans: ${fontStack(fonts.sans)};`,
    `--amp-spacing: ${rem(spacingUnit)};`,
    ...Object.entries(radius).map(
      ([name, px]) => `--amp-radius-${name}: ${px === radius.full ? '9999px' : rem(px)};`,
    ),
    ...Object.entries(typeScale).flatMap(([name, [size, lineHeight]]) => [
      `--amp-text-${name}: ${rem(size)};`,
      `--amp-text-${name}-line-height: ${rem(lineHeight)};`,
    ]),
  ].map((line) => `  ${line}`);

  return `${HEADER}
:root {
${shared.join('\n')}
}

:lang(ar) {
  --amp-font-sans: ${fontStack(fonts.sansArabic)};
}

:root,
:root[data-theme='light'] {
${themeVariables('light', '  ')}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) {
${themeVariables('dark', '    ')}
  }
}

:root[data-theme='dark'] {
${themeVariables('dark', '  ')}
}
`;
}

/**
 * Tailwind CSS theme: replaces Tailwind's default colours, fonts, sizes, radii and shadows with
 * Amplify's, so off-brand utilities such as `bg-red-500` do not exist.
 */
export function renderTailwindTheme(): string {
  const lines = [
    '--color-*: initial;',
    ...COLOR_TOKENS.map((token) => `--color-${token}: var(--amp-color-${token});`),
    '--color-scrim: var(--amp-color-scrim);',
    '--font-*: initial;',
    '--font-display: var(--amp-font-display);',
    '--font-sans: var(--amp-font-sans);',
    '--spacing: var(--amp-spacing);',
    '--radius-*: initial;',
    ...Object.keys(radius).map((name) => `--radius-${name}: var(--amp-radius-${name});`),
    '--text-*: initial;',
    ...Object.keys(typeScale).flatMap((name) => [
      `--text-${name}: var(--amp-text-${name});`,
      `--text-${name}--line-height: var(--amp-text-${name}-line-height);`,
    ]),
    '--shadow-*: initial;',
    '--shadow-card: var(--amp-shadow-card);',
    '--shadow-raised: var(--amp-shadow-raised);',
  ].map((line) => `  ${line}`);

  return `${HEADER}
@import './tokens.css';

/* Generate the classes the components use. */
@source '../src';

/* \`dark:\` follows the data-theme attribute that the app sets on <html>. */
@custom-variant dark (&:where([data-theme='dark'], [data-theme='dark'] *));

@theme inline {
${lines.join('\n')}
}
`;
}
