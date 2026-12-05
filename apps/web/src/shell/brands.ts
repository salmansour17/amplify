/**
 * The brands in the switcher. Temporary until brands come from the API (task P1-01):
 * Balesh, the prototype's real startup, and one example brand to show switching.
 */
export const BRANDS = [
  { id: 'balesh', name: 'Balesh' },
  { id: 'example', nameKey: 'shell.exampleBrand' },
] as const;

export type BrandId = (typeof BRANDS)[number]['id'];
