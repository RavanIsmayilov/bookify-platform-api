import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { Gauge } from 'prom-client';

import { QUEUE_NAMES } from '../common/constants';
import { MetricsService } from '../infrastructure/metrics/metrics.service';

/**
 * Queue depth, read from Redis on each scrape. Every worker replica reports the
 * same numbers, so aggregate with max(), not sum().
 */
@Injectable()
export class QueueMetricsService {
  constructor(
    metrics: MetricsService,
    @InjectQueue(QUEUE_NAMES.HOLD_EXPIRY) holds: Queue,
    @InjectQueue(QUEUE_NAMES.NOTIFICATIONS) notifications: Queue,
    @InjectQueue(QUEUE_NAMES.REMINDERS) reminders: Queue,
  ) {
    new Gauge({
      name: 'bookify_queue_jobs',
      help: 'Jobs in each queue by state',
      labelNames: ['queue', 'state'],
      registers: [metrics.registry],
      async collect() {
        await Promise.all(
          [holds, notifications, reminders].map(async (queue) => {
            const counts = await queue.getJobCounts('waiting', 'active', 'delayed', 'failed');
            for (const [state, count] of Object.entries(counts)) {
              this.set({ queue: queue.name, state }, count);
            }
          }),
        );
      },
    });
  }
}
