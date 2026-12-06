import type { Locale, Role } from '@amplify/db';
import { INVITATION_DAYS } from './invitations.js';

export interface EmailContent {
  subject: string;
  text: string;
}

const ROLE_NAMES: Record<Locale, Record<Role, string>> = {
  ar: { owner: 'مالك', admin: 'مدير', editor: 'محرر', reviewer: 'مراجع' },
  en: { owner: 'an owner', admin: 'an admin', editor: 'an editor', reviewer: 'a reviewer' },
};

/**
 * The invitation email, in the organisation's language. Plain text, built only from the
 * organisation's name, the role and the link: nothing is made up about the inviter or the invitee.
 */
export function invitationEmail(input: {
  locale: Locale;
  organization: string;
  role: Role;
  link: string;
}): EmailContent {
  const role = ROLE_NAMES[input.locale][input.role];
  const days = String(INVITATION_DAYS);
  if (input.locale === 'ar') {
    return {
      subject: `دعوة للانضمام إلى ${input.organization} على أمبليفاي`,
      text: [
        `تمت دعوتك للانضمام إلى ${input.organization} على أمبليفاي بدور ${role}.`,
        '',
        'لقبول الدعوة، افتح هذا الرابط وسجّل الدخول بعنوان البريد الإلكتروني الذي وصلتك عليه هذه الرسالة:',
        input.link,
        '',
        `يعمل الرابط لمدة ${days} أيام. إذا لم تكن تتوقع هذه الدعوة، تجاهل هذه الرسالة.`,
      ].join('\n'),
    };
  }
  return {
    subject: `Join ${input.organization} on Amplify`,
    text: [
      `You have been invited to join ${input.organization} on Amplify as ${role}.`,
      '',
      'To accept, open this link and sign in with the email address this message was sent to:',
      input.link,
      '',
      `The link works for ${days} days. If you were not expecting this invitation, ignore this email.`,
    ].join('\n'),
  };
}
