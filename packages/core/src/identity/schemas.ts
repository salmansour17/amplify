import { z } from 'zod';
import { ROLES } from './roles.js';

const name = z.string().trim().min(1).max(120);
const locale = z.enum(['ar', 'en']);

/** A new organisation. The person creating it becomes its owner. */
export const CreateOrganizationInput = z.strictObject({
  name,
  kind: z.enum(['business', 'agency']),
  locale: locale.optional(),
});
export type CreateOrganizationInput = z.infer<typeof CreateOrganizationInput>;

/** A change to an organisation's name or language. At least one of them. */
export const UpdateOrganizationInput = z
  .strictObject({ name: name.optional(), locale: locale.optional() })
  .refine((input) => input.name !== undefined || input.locale !== undefined, {
    error: 'Give a name or a locale to change',
  });
export type UpdateOrganizationInput = z.infer<typeof UpdateOrganizationInput>;

/** A member's new role. */
export const ChangeRoleInput = z.strictObject({ role: z.enum(ROLES) });
export type ChangeRoleInput = z.infer<typeof ChangeRoleInput>;
