import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService, HealthIndicatorResult } from '@nestjs/terminus';

import { Public } from '../../common/decorators/public.decorator';
import { RedisService } from '../../infrastructure/cache/redis.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@Public()
@ApiTags('Health')
@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Liveness probe' })
  liveness() {
    return { status: 'ok' };
  }

  @Get('ready')
  @HealthCheck()
  @ApiOperation({ summary: 'Readiness probe: checks database and Redis connectivity' })
  readiness() {
    return this.health.check([
      async (): Promise<HealthIndicatorResult> => {
        const healthy = await this.prisma.isHealthy();
        if (!healthy) throw new Error('Database is not reachable');
        return { database: { status: 'up' } };
      },
      async (): Promise<HealthIndicatorResult> => {
        const healthy = await this.redis.isHealthy();
        if (!healthy) throw new Error('Redis is not reachable');
        return { redis: { status: 'up' } };
      },
    ]);
  }
}
