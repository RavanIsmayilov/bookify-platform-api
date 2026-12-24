import { createServer, Server } from 'http';

import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NextFunction, Request, Response } from 'express';
import { collectDefaultMetrics, Counter, Histogram, Registry } from 'prom-client';

import { AppConfig } from '../../config/configuration';

/**
 * Serves /metrics on its own port, so the ingress never exposes it, and so the
 * worker, which has no HTTP API, can be scraped and probed the same way.
 */
@Injectable()
export class MetricsService implements OnApplicationBootstrap, OnApplicationShutdown {
  readonly registry = new Registry();
  private readonly logger = new Logger(MetricsService.name);
  private server?: Server;

  private readonly httpDuration = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests',
    labelNames: ['method', 'route', 'status'],
    buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [this.registry],
  });

  readonly jobsProcessed = new Counter({
    name: 'bookify_jobs_processed_total',
    help: 'Queue job attempts by result',
    labelNames: ['queue', 'result'],
    registers: [this.registry],
  });

  constructor(private readonly configService: ConfigService<AppConfig, true>) {
    collectDefaultMetrics({ register: this.registry });
  }

  /** Labels use the route pattern, not the URL: IDs would create endless series. */
  readonly httpMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    const stop = this.httpDuration.startTimer();
    res.on('finish', () => {
      const route = (req.route as { path?: string } | undefined)?.path ?? 'unmatched';
      stop({ method: req.method, route, status: res.statusCode });
    });
    next();
  };

  async onApplicationBootstrap(): Promise<void> {
    const port = this.configService.get('metricsPort', { infer: true });
    if (port === 0) return;

    this.server = createServer((req, res) => {
      if (req.url !== '/metrics') {
        res.writeHead(404).end();
        return;
      }
      this.registry
        .metrics()
        .then((body) => res.writeHead(200, { 'content-type': this.registry.contentType }).end(body))
        .catch((error: unknown) => {
          this.logger.error('Could not collect metrics', error);
          res.writeHead(500).end();
        });
    });
    await new Promise<void>((resolve, reject) => {
      this.server?.once('error', reject).listen(port, resolve);
    });
    this.logger.log(`Metrics available on port ${port}`);
  }

  onApplicationShutdown(): void {
    this.server?.close();
  }
}
