import { Injectable, Logger } from '@nestjs/common';

import { EmailMessage, EmailProvider } from './notification-provider.interface';

/**
 * Development stand-in for a real email provider (SendGrid, SES, Postmark...).
 * Logs the outbound message instead of delivering it, keeping local/dev/CI
 * environments free of real provider credentials.
 */
@Injectable()
export class LoggerEmailProvider implements EmailProvider {
  private readonly logger = new Logger('EmailProvider');

  async send(message: EmailMessage): Promise<void> {
    this.logger.log(`Email -> ${message.to} | Subject: ${message.subject}\n${message.body}`);
    return Promise.resolve();
  }
}
