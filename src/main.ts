import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { AppConfig } from './config/configuration';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));
  configureApp(app);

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

  const port = app.get(ConfigService<AppConfig, true>).get('port', { infer: true });
  await app.listen(port);
}

void bootstrap();
