import { Injectable, Logger } from '@nestjs/common';

import { SmsMessage, SmsProvider } from './notification-provider.interface';

/**
 * Development stand-in for a real SMS provider (Twilio, Vonage...). Logs the
 * outbound message instead of delivering it.
 */
@Injectable()
export class LoggerSmsProvider implements SmsProvider {
  private readonly logger = new Logger('SmsProvider');

  async send(message: SmsMessage): Promise<void> {
    this.logger.log(`SMS -> ${message.to} | ${message.body}`);
    return Promise.resolve();
  }
}
