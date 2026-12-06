import { describe, expect, it } from 'vitest';
import { invitationEmail } from './emails.js';

const link = 'https://app.example/invite/token';

describe('invitation email', () => {
  it('is in English with the organisation, the role and the link', () => {
    const email = invitationEmail({
      locale: 'en',
      organization: 'Demo agency',
      role: 'editor',
      link,
    });
    expect(email.subject).toBe('Join Demo agency on Amplify');
    expect(email.text).toContain('join Demo agency on Amplify as an editor.');
    expect(email.text).toContain(`\n${link}\n`);
    expect(email.text).toContain('7 days');
  });

  it('is in Arabic for an Arabic organisation', () => {
    const email = invitationEmail({
      locale: 'ar',
      organization: 'Demo agency',
      role: 'reviewer',
      link,
    });
    expect(email.subject).toContain('Demo agency');
    expect(email.text).toContain('بدور مراجع');
    expect(email.text).toContain(link);
  });
});
