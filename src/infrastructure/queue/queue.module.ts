import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AppConfig } from '../../config/configuration';

/**
 * Establishes the shared Redis connection for BullMQ once, globally.
 * Feature modules (Holds, Notifications, Workers) each call
 * `BullModule.registerQueue({ name })` for the specific queues they need to
 * inject — that is the standard @nestjs/bullmq pattern and does not open
 * duplicate connections, since they all reuse this root connection config.
 */
@Module({
  imports: [
    BullModule.forRootAsync({
      useFactory: (configService: ConfigService<AppConfig, true>) => {
        const redisConfig = configService.get('redis', { infer: true });
        return {
          connection: {
            host: redisConfig.host,
            port: redisConfig.port,
            password: redisConfig.password,
            maxRetriesPerRequest: null,
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
