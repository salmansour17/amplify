/** Supabase Auth error codes we explain in words; anything else gets a general message. */
const KNOWN: Record<string, string> = {
  invalid_credentials: 'auth.errors.invalidCredentials',
  email_not_confirmed: 'auth.errors.emailNotConfirmed',
  user_already_exists: 'auth.errors.userExists',
  email_exists: 'auth.errors.userExists',
  weak_password: 'auth.errors.weakPassword',
  over_email_send_rate_limit: 'auth.errors.rateLimit',
  over_request_rate_limit: 'auth.errors.rateLimit',
  email_address_invalid: 'auth.errors.invalidEmail',
  validation_failed: 'auth.errors.invalidEmail',
};

/** The translation key for an error from Supabase Auth. */
export function authErrorKey(error: { code?: string | undefined } | null): string {
  return (error?.code && KNOWN[error.code]) || 'auth.errors.generic';
}
