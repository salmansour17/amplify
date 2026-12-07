import { z } from 'zod';

const name = z.string().trim().min(1).max(120);
const locale = z.enum(['ar', 'en']);
/** A public website: http or https only, so a link in the app can never run script. */
const website = z
  .string()
  .trim()
  .max(2048)
  .pipe(z.url({ protocol: /^https?$/ }));

/** A new brand: its name, the language it mostly speaks, and its website if it has one. */
export const CreateBrandInput = z.strictObject({
  name,
  locale: locale.optional(),
  website: website.optional(),
});
export type CreateBrandInput = z.infer<typeof CreateBrandInput>;

/** A change to a brand. At least one field; an empty website removes it. */
export const UpdateBrandInput = z
  .strictObject({
    name: name.optional(),
    locale: locale.optional(),
    website: z.union([website, z.literal('').transform(() => null), z.null()]).optional(),
  })
  .refine((input) => Object.keys(input).length > 0, {
    error: 'Give a name, a locale or a website to change',
  });
export type UpdateBrandInput = z.infer<typeof UpdateBrandInput>;
