// Audiences (P1-03, PRD "segment separation"): who a brand speaks to, and in which variety of
// its language. Shared so the web app offers exactly the choices the API accepts.

/** The dialects each language can be written in. The first markets are Jordan and Egypt. */
export const DIALECTS = {
  ar: ['ar-JO', 'ar-EG', 'ar-SA', 'ar-AE', 'ar-MSA'],
  en: ['en-GB', 'en-US'],
} as const;

export type AudienceLanguage = keyof typeof DIALECTS;
export type Dialect = (typeof DIALECTS)[AudienceLanguage][number];

/** True when `dialect` is one of the dialects of `language`. */
export function dialectFits(language: AudienceLanguage, dialect: string): dialect is Dialect {
  return (DIALECTS[language] as readonly string[]).includes(dialect);
}

/** How formally the brand speaks to this audience. */
export const REGISTERS = ['formal', 'neutral', 'casual'] as const;
export type Register = (typeof REGISTERS)[number];

/** Where the brand reaches this audience. */
export const PLATFORMS = [
  'instagram',
  'facebook',
  'tiktok',
  'linkedin',
  'x',
  'youtube',
  'whatsapp',
  'email',
] as const;
export type Platform = (typeof PLATFORMS)[number];

/** At most this many example posts per audience; they show the voice, not the archive. */
export const MAX_EXAMPLE_POSTS = 5;
