export interface AppConfig {
  nodeEnv: string;
  port: number;
  metricsPort: number;
  trustProxyHops: number;
  apiPrefix: string;
  corsOrigins: string[];
  database: {
    url: string;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
  };
  jwt: {
    accessSecret: string;
    accessTtl: string;
    refreshSecret: string;
    refreshTtl: string;
  };
  security: {
    bcryptSaltRounds: number;
    authRateLimit: { ttl: number; limit: number };
    publicRateLimit: { ttl: number; limit: number };
    webhookRateLimit: { ttl: number; limit: number };
    bodyLimit: string;
  };
  booking: {
    holdTtlSeconds: number;
    minBookingNoticeMinutes: number;
    maxAdvanceBookingDays: number;
    defaultSlotIntervalMinutes: number;
    cancellationDeadlineHours: number;
  };
  reminders: {
    offsetsMinutes: number[];
  };
  payments: {
    webhookSecret: string;
  };
  logLevel: string;
}

export default (): AppConfig => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  metricsPort: parseInt(process.env.METRICS_PORT ?? '0', 10),
  trustProxyHops: parseInt(process.env.TRUST_PROXY_HOPS ?? '0', 10),
  apiPrefix: process.env.API_PREFIX ?? 'api/v1',
  corsOrigins: (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  database: {
    url: process.env.DATABASE_URL as string,
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET as string,
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET as string,
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '30d',
  },
  security: {
    bcryptSaltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS ?? '12', 10),
    authRateLimit: {
      ttl: parseInt(process.env.AUTH_RATE_LIMIT_TTL ?? '60', 10),
      limit: parseInt(process.env.AUTH_RATE_LIMIT_LIMIT ?? '10', 10),
    },
    publicRateLimit: {
      ttl: parseInt(process.env.PUBLIC_RATE_LIMIT_TTL ?? '60', 10),
      limit: parseInt(process.env.PUBLIC_RATE_LIMIT_LIMIT ?? '30', 10),
    },
    webhookRateLimit: {
      ttl: parseInt(process.env.WEBHOOK_RATE_LIMIT_TTL ?? '60', 10),
      limit: parseInt(process.env.WEBHOOK_RATE_LIMIT_LIMIT ?? '60', 10),
    },
    bodyLimit: process.env.BODY_LIMIT ?? '1mb',
  },
  booking: {
    holdTtlSeconds: parseInt(process.env.HOLD_TTL_SECONDS ?? '600', 10),
    minBookingNoticeMinutes: parseInt(process.env.MIN_BOOKING_NOTICE_MINUTES ?? '30', 10),
    maxAdvanceBookingDays: parseInt(process.env.MAX_ADVANCE_BOOKING_DAYS ?? '90', 10),
    defaultSlotIntervalMinutes: parseInt(process.env.DEFAULT_SLOT_INTERVAL_MINUTES ?? '15', 10),
    cancellationDeadlineHours: parseInt(process.env.CANCELLATION_DEADLINE_HOURS ?? '24', 10),
  },
  reminders: {
    offsetsMinutes: (process.env.REMINDER_OFFSETS_MINUTES ?? '1440,60')
      .split(',')
      .map((value) => parseInt(value.trim(), 10))
      .filter((value) => !Number.isNaN(value)),
  },
  payments: {
    webhookSecret: process.env.PAYMENTS_WEBHOOK_SECRET as string,
  },
  logLevel: process.env.LOG_LEVEL ?? 'info',
});
