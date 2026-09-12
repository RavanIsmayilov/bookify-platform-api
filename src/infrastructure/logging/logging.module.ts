import { IncomingMessage } from 'http';

import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { v4 as uuidv4 } from 'uuid';

import { AppConfig } from '../../config/configuration';
import { REQUEST_ID_HEADER } from '../../common/constants';

@Module({
  imports: [
    LoggerModule.forRootAsync({
      useFactory: (configService: ConfigService<AppConfig, true>) => {
        const isProduction = configService.get('nodeEnv', { infer: true }) === 'production';

        return {
          pinoHttp: {
            level: configService.get('logLevel', { infer: true }),
            genReqId: (req: IncomingMessage) =>
              (req.headers[REQUEST_ID_HEADER] as string | undefined) ?? uuidv4(),
            transport: isProduction
              ? undefined
              : { target: 'pino-pretty', options: { singleLine: true } },
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'req.body.password',
                'req.body.passwordHash',
                'req.body.refreshToken',
                'req.body.accessToken',
                'req.body.cardNumber',
                '*.passwordHash',
                '*.refreshToken',
              ],
              censor: '[REDACTED]',
            },
            customProps: (req: IncomingMessage) => ({
              requestId: req.headers[REQUEST_ID_HEADER],
            }),
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  exports: [LoggerModule],
})
export class LoggingModule {}
