/** Joins class names, skipping empty values. Classes passed by a caller come last. */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/** The focus ring every interactive element shares: teal, outside the element, keyboard only. */
export const focusRing =
  'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
