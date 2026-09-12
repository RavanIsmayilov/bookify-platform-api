import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import { AppConfig } from '../../config/configuration';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  public readonly client: Redis;

  constructor(private readonly configService: ConfigService<AppConfig, true>) {
    const redisConfig = this.configService.get('redis', { infer: true });
    this.client = new Redis({
      host: redisConfig.host,
      port: redisConfig.port,
      password: redisConfig.password,
      maxRetriesPerRequest: 3,
      lazyConnect: false,
    });
  }

  onModuleInit(): void {
    // Connection is established lazily by ioredis on first command.
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit();
  }

  async isHealthy(): Promise<boolean> {
    try {
      const pong = await this.client.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  async setJson<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  async deleteByPattern(pattern: string): Promise<void> {
    const stream = this.client.scanStream({ match: pattern, count: 100 });
    const pipeline = this.client.pipeline();
    let hasKeys = false;

    for await (const keys of stream) {
      for (const key of keys as string[]) {
        hasKeys = true;
        pipeline.del(key);
      }
    }

    if (hasKeys) {
      await pipeline.exec();
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }
}
