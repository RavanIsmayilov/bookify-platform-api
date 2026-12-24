import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as express from 'express';
import helmet from 'helmet';

import { AppConfig } from './config/configuration';
import { MetricsService } from './infrastructure/metrics/metrics.service';

/** HTTP pipeline shared by the server entry point and the integration tests. */
export function configureApp(app: NestExpressApplication): void {
  const configService = app.get(ConfigService<AppConfig, true>);

  // Behind an ingress, req.ip must come from X-Forwarded-For; otherwise the rate
  // limiter counts all clients as one.
  app.set('trust proxy', configService.get('trustProxyHops', { infer: true }));

  app.use(app.get(MetricsService).httpMiddleware);

  const bodyLimit = configService.get('security', { infer: true }).bodyLimit;
  app.use(express.json({ limit: bodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: bodyLimit }));

  app.use(helmet());
  app.enableCors({
    origin: configService.get('corsOrigins', { infer: true }).length
      ? configService.get('corsOrigins', { infer: true })
      : true,
    credentials: true,
  });

  const apiPrefix = configService.get('apiPrefix', { infer: true });
  app.setGlobalPrefix(apiPrefix, { exclude: ['health', 'ready'] });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
}
