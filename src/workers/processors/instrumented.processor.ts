import { OnWorkerEvent, WorkerHost } from '@nestjs/bullmq';
import { Inject } from '@nestjs/common';

import { MetricsService } from '../../infrastructure/metrics/metrics.service';

/** Counts finished and failed job attempts for every queue. */
export abstract class InstrumentedProcessor extends WorkerHost {
  @Inject(MetricsService) private readonly metrics: MetricsService;

  @OnWorkerEvent('completed')
  onCompleted(): void {
    this.metrics.jobsProcessed.inc({ queue: this.worker.name, result: 'completed' });
  }

  @OnWorkerEvent('failed')
  onFailed(): void {
    this.metrics.jobsProcessed.inc({ queue: this.worker.name, result: 'failed' });
  }
}
