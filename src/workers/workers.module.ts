import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import configuration from '../config/configuration';
import { validateEnv } from '../config/env.validation';
import { PrismaModule } from '../infrastructure/database/prisma.module';
import { RedisModule } from '../infrastructure/cache/redis.module';
import { QueueModule } from '../infrastructure/queue/queue.module';
import { LoggingModule } from '../infrastructure/logging/logging.module';
import { NotificationsInfraModule } from '../infrastructure/notifications/notifications-infra.module';
import { AuditLogsModule } from '../modules/audit-logs/audit-logs.module';
import { HoldsModule } from '../modules/holds/holds.module';
import { NotificationsModule } from '../modules/notifications/notifications.module';

import { HoldExpiryProcessor } from './processors/hold-expiry.processor';
import { NotificationDeliveryProcessor } from './processors/notification-delivery.processor';
import { ReminderProcessor } from './processors/reminder.processor';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration], validate: validateEnv }),
    LoggingModule,
    PrismaModule,
    RedisModule,
    QueueModule,
    NotificationsInfraModule,
    AuditLogsModule,
    HoldsModule,
    NotificationsModule,
  ],
  providers: [HoldExpiryProcessor, NotificationDeliveryProcessor, ReminderProcessor],
})
export class WorkersModule {}
