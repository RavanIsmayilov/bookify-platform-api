import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';

enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

class EnvironmentVariables {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv = NodeEnv.Development;

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  @IsString()
  API_PREFIX = 'api/v1';

  @IsString()
  CORS_ORIGINS = '';

  @IsString()
  DATABASE_URL: string;

  @IsString()
  REDIS_HOST = 'localhost';

  @IsInt()
  REDIS_PORT = 6379;

  @IsOptional()
  @IsString()
  REDIS_PASSWORD?: string;

  @IsString()
  JWT_ACCESS_SECRET: string;

  @IsString()
  JWT_ACCESS_TTL = '15m';

  @IsString()
  JWT_REFRESH_SECRET: string;

  @IsString()
  JWT_REFRESH_TTL = '30d';

  @IsInt()
  BCRYPT_SALT_ROUNDS = 12;

  @IsInt()
  AUTH_RATE_LIMIT_TTL = 60;

  @IsInt()
  AUTH_RATE_LIMIT_LIMIT = 10;

  @IsInt()
  PUBLIC_RATE_LIMIT_TTL = 60;

  @IsInt()
  PUBLIC_RATE_LIMIT_LIMIT = 30;

  @IsInt()
  WEBHOOK_RATE_LIMIT_TTL = 60;

  @IsInt()
  WEBHOOK_RATE_LIMIT_LIMIT = 60;

  @IsString()
  BODY_LIMIT = '1mb';

  @IsInt()
  HOLD_TTL_SECONDS = 600;

  @IsInt()
  MIN_BOOKING_NOTICE_MINUTES = 30;

  @IsInt()
  MAX_ADVANCE_BOOKING_DAYS = 90;

  @IsInt()
  DEFAULT_SLOT_INTERVAL_MINUTES = 15;

  @IsInt()
  CANCELLATION_DEADLINE_HOURS = 24;

  @IsString()
  REMINDER_OFFSETS_MINUTES = '1440,60';

  @IsString()
  PAYMENTS_WEBHOOK_SECRET: string;

  @IsString()
  LOG_LEVEL = 'info';
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validatedConfig, { skipMissingProperties: false });

  if (errors.length > 0) {
    const message = errors
      .map((error) => Object.values(error.constraints ?? {}).join(', '))
      .join('; ');
    throw new Error(`Environment validation failed: ${message}`);
  }

  return validatedConfig;
}
