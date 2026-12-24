import { plainToInstance } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min, validateSync } from 'class-validator';

enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

// Keep explicit types: decorator metadata (and so string-to-number conversion of
// env values) is not emitted correctly for types inferred from the default value.
class EnvironmentVariables {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv = NodeEnv.Development;

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsInt()
  @Min(0)
  @Max(65535)
  METRICS_PORT: number = 0;

  @IsInt()
  @Min(0)
  TRUST_PROXY_HOPS: number = 0;

  @IsString()
  API_PREFIX: string = 'api/v1';

  @IsString()
  CORS_ORIGINS: string = '';

  @IsString()
  DATABASE_URL: string;

  @IsString()
  REDIS_HOST: string = 'localhost';

  @IsInt()
  REDIS_PORT: number = 6379;

  @IsOptional()
  @IsString()
  REDIS_PASSWORD?: string;

  @IsString()
  JWT_ACCESS_SECRET: string;

  @IsString()
  JWT_ACCESS_TTL: string = '15m';

  @IsString()
  JWT_REFRESH_SECRET: string;

  @IsString()
  JWT_REFRESH_TTL: string = '30d';

  @IsInt()
  BCRYPT_SALT_ROUNDS: number = 12;

  @IsInt()
  AUTH_RATE_LIMIT_TTL: number = 60;

  @IsInt()
  AUTH_RATE_LIMIT_LIMIT: number = 10;

  @IsInt()
  PUBLIC_RATE_LIMIT_TTL: number = 60;

  @IsInt()
  PUBLIC_RATE_LIMIT_LIMIT: number = 30;

  @IsInt()
  WEBHOOK_RATE_LIMIT_TTL: number = 60;

  @IsInt()
  WEBHOOK_RATE_LIMIT_LIMIT: number = 60;

  @IsString()
  BODY_LIMIT: string = '1mb';

  @IsInt()
  HOLD_TTL_SECONDS: number = 600;

  @IsInt()
  MIN_BOOKING_NOTICE_MINUTES: number = 30;

  @IsInt()
  MAX_ADVANCE_BOOKING_DAYS: number = 90;

  @IsInt()
  DEFAULT_SLOT_INTERVAL_MINUTES: number = 15;

  @IsInt()
  CANCELLATION_DEADLINE_HOURS: number = 24;

  @IsString()
  REMINDER_OFFSETS_MINUTES: string = '1440,60';

  @IsString()
  PAYMENTS_WEBHOOK_SECRET: string;

  @IsString()
  LOG_LEVEL: string = 'info';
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
