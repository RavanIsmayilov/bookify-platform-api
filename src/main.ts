import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import * as express from 'express';
import helmet from 'helmet';

import { AppModule } from './app.module';
import { AppConfig } from './config/configuration';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });

  const configService = app.get(ConfigService<AppConfig, true>);
  app.useLogger(app.get(Logger));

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

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Bookify Platform API')
    .setDescription(
      'Multi-tenant appointment and reservation management platform for clinics, salons, consulting businesses, repair centers, and education providers.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('Auth')
    .addTag('Organizations')
    .addTag('Users')
    .addTag('Branches')
    .addTag('Services')
    .addTag('Staff')
    .addTag('Customers')
    .addTag('Schedules')
    .addTag('Availability')
    .addTag('Booking Holds')
    .addTag('Bookings')
    .addTag('Payments')
    .addTag('Notifications')
    .addTag('Audit Logs')
    .addTag('Reports')
    .addTag('Public Booking Flow')
    .addTag('Health')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);

  app.enableShutdownHooks();

  const port = configService.get('port', { infer: true });
  await app.listen(port);
}

void bootstrap();
