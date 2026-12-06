import { Global, Module } from '@nestjs/common';
import { LogMailer, MAILER } from './mailer.js';

/** The mailer for the whole API. */
@Global()
@Module({
  providers: [{ provide: MAILER, useClass: LogMailer }],
  exports: [MAILER],
})
export class MailModule {}
