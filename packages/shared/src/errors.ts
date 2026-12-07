/**
 * What went wrong in domain terms. The API turns each kind into an HTTP status, so domain code
 * never deals with HTTP:
 *
 * - `not_found`: the thing does not exist for this caller (404). Also used when it belongs to
 *   another organisation, so ids reveal nothing.
 * - `forbidden`: the caller's role does not allow it (403).
 * - `conflict`: it would break a rule, such as leaving an organisation without an owner (409).
 * - `invalid`: the input is wrong (400).
 */
export type DomainErrorKind = 'not_found' | 'forbidden' | 'conflict' | 'invalid';

export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    /** A stable code for clients and tests, such as `last_owner`. */
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a UUID. Ids from a URL are checked first, so a malformed one is "not found". */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}
