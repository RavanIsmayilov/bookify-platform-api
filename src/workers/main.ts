import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { WorkersModule } from './workers.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkersModule, { bufferLogs: true });
  const logger = app.get(Logger);
  app.useLogger(logger);
  app.enableShutdownHooks();

  logger.log(
    'Bookify worker process started: processing hold-expiry, notifications, and reminder queues',
  );

  process.on('SIGTERM', () => {
    logger.log('SIGTERM received, shutting down worker gracefully');
    void app.close().then(() => process.exit(0));
  });

  process.on('SIGINT', () => {
    logger.log('SIGINT received, shutting down worker gracefully');
    void app.close().then(() => process.exit(0));
  });
}

void bootstrap();
