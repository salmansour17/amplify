/**
 * Amplify design tokens. Source of truth for colours is docs/brand/BRAND.md; a test keeps them equal.
 * Light colours carry the product; pomegranate and teal are accents (BRAND.md, colour roles).
 */

export const THEMES = ['light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const COLOR_TOKENS = [
  'ground',
  'surface',
  'blush',
  'ink',
  'muted',
  'line',
  'primary',
  'primary-deep',
  'on-primary',
  'accent',
  'accent-strong',
  'accent-soft',
  'on-accent',
  'warning',
  'warning-strong',
  'warning-soft',
] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];

export const colors: Record<Theme, Record<ColorToken, string>> = {
  light: {
    ground: '#ffffff',
    surface: '#f8f4f5',
    blush: '#fbeaee',
    ink: '#22121a',
    muted: '#6e5a62',
    line: '#ede3e6',
    primary: '#b3183a',
    'primary-deep': '#8e0f2c',
    'on-primary': '#ffffff',
    accent: '#1f8a84',
    'accent-strong': '#17746f',
    'accent-soft': '#e3f3f1',
    'on-accent': '#ffffff',
    warning: '#a86400',
    'warning-strong': '#965a00',
    'warning-soft': '#fdf1dc',
  },
  dark: {
    ground: '#160d11',
    surface: '#21151a',
    blush: '#3a1d26',
    ink: '#f5ecef',
    muted: '#b9a4ac',
    line: '#3a2a31',
    primary: '#f0567a',
    'primary-deep': '#ff7d9a',
    'on-primary': '#160d11',
    accent: '#4fc2ba',
    'accent-strong': '#4fc2ba',
    'accent-soft': '#14302e',
    'on-accent': '#160d11',
    warning: '#f2b14c',
    'warning-strong': '#f2b14c',
    'warning-soft': '#3a2c12',
  },
};

/**
 * Alexandria for display in both scripts. Interface text is Inter, or IBM Plex Sans Arabic inside
 * anything marked `lang="ar"`, so Arabic digits and punctuation match the Arabic letters.
 * The web app loads the variable versions ("... Variable") from Fontsource.
 */
export const fonts = {
  display: ['Alexandria Variable', 'Alexandria', 'IBM Plex Sans Arabic', 'system-ui', 'sans-serif'],
  sans: ['Inter Variable', 'Inter', 'IBM Plex Sans Arabic', 'system-ui', 'sans-serif'],
  sansArabic: ['IBM Plex Sans Arabic', 'Inter Variable', 'Inter', 'system-ui', 'sans-serif'],
} as const;

/** Font size and line height in pixels. Line heights are generous so Arabic marks have room. */
export const typeScale = {
  xs: [12, 18],
  sm: [14, 22],
  base: [16, 26],
  lg: [18, 28],
  xl: [20, 30],
  '2xl': [24, 34],
  '3xl': [30, 40],
  '4xl': [36, 46],
} as const satisfies Record<string, readonly [number, number]>;

/** Corner radius in pixels. Cards use `lg` (16px, Soft studio). */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const;

/** Every space is a multiple of this many pixels. */
export const spacingUnit = 4;

/** The veil behind dialogs. */
export const scrim: Record<Theme, string> = {
  light: 'rgb(34 18 26 / 0.32)',
  dark: 'rgb(0 0 0 / 0.6)',
};

/** Very soft shadows: `card` for cards on the surface, `raised` for popovers and dialogs. */
export const shadows: Record<Theme, { card: string; raised: string }> = {
  light: {
    card: '0 1px 2px rgb(34 18 26 / 0.04), 0 8px 24px rgb(34 18 26 / 0.05)',
    raised: '0 2px 4px rgb(34 18 26 / 0.06), 0 16px 40px rgb(34 18 26 / 0.1)',
  },
  dark: {
    card: '0 1px 2px rgb(0 0 0 / 0.3)',
    raised: '0 2px 4px rgb(0 0 0 / 0.35), 0 16px 40px rgb(0 0 0 / 0.45)',
  },
};
