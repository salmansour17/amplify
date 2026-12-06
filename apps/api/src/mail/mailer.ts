import { Logger } from '@nestjs/common';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Sends email. A real provider plugs in here, with a decision record choosing it. */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export const MAILER = Symbol('MAILER');

/**
 * The only mailer until an email provider is chosen (P0-16): it writes each message to the log,
 * so a developer can open an invitation link from the API's output. In production it logs only
 * that a message was not sent, never the body, because invitation links carry a secret token.
 */
export class LogMailer implements Mailer {
  private readonly logger = new Logger('Mail');

  send(message: MailMessage): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      this.logger.warn(`No email provider: "${message.subject}" was not sent.`);
    } else {
      this.logger.log(`To ${message.to}: ${message.subject}\n${message.text}`);
    }
    return Promise.resolve();
  }
}
