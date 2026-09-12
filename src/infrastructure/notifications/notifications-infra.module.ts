import { Module } from '@nestjs/common';

import { LoggerEmailProvider } from './logger-email.provider';
import { LoggerSmsProvider } from './logger-sms.provider';
import { EMAIL_PROVIDER, SMS_PROVIDER } from './notification-provider.interface';

@Module({
  providers: [
    { provide: EMAIL_PROVIDER, useClass: LoggerEmailProvider },
    { provide: SMS_PROVIDER, useClass: LoggerSmsProvider },
  ],
  exports: [EMAIL_PROVIDER, SMS_PROVIDER],
})
export class NotificationsInfraModule {}
