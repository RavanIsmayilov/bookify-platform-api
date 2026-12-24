import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { QUEUE_NAMES } from '../common/constants';
import configuration from '../config/configuration';
import { validateEnv } from '../config/env.validation';
import { PrismaModule } from '../infrastructure/database/prisma.module';
import { RedisModule } from '../infrastructure/cache/redis.module';
import { QueueModule } from '../infrastructure/queue/queue.module';
import { LoggingModule } from '../infrastructure/logging/logging.module';
import { MetricsModule } from '../infrastructure/metrics/metrics.module';
import { NotificationsInfraModule } from '../infrastructure/notifications/notifications-infra.module';
import { AuditLogsModule } from '../modules/audit-logs/audit-logs.module';
import { HoldsModule } from '../modules/holds/holds.module';
import { NotificationsModule } from '../modules/notifications/notifications.module';

import { HoldExpiryProcessor } from './processors/hold-expiry.processor';
import { NotificationDeliveryProcessor } from './processors/notification-delivery.processor';
import { ReminderProcessor } from './processors/reminder.processor';
import { QueueMetricsService } from './queue-metrics.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration], validate: validateEnv }),
    LoggingModule,
    MetricsModule,
    PrismaModule,
    RedisModule,
    QueueModule,
    NotificationsInfraModule,
    AuditLogsModule,
    HoldsModule,
    NotificationsModule,
    BullModule.registerQueue(...Object.values(QUEUE_NAMES).map((name) => ({ name }))),
  ],
  providers: [
    HoldExpiryProcessor,
    NotificationDeliveryProcessor,
    ReminderProcessor,
    QueueMetricsService,
  ],
})
export class WorkersModule {}
