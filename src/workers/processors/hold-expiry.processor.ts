import { Processor } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';

import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants';
import { HoldsService } from '../../modules/holds/holds.service';

import { InstrumentedProcessor } from './instrumented.processor';

interface ExpireHoldJobData {
  holdId: string;
}

@Processor(QUEUE_NAMES.HOLD_EXPIRY)
export class HoldExpiryProcessor extends InstrumentedProcessor {
  private readonly logger = new Logger(HoldExpiryProcessor.name);

  constructor(private readonly holdsService: HoldsService) {
    super();
  }

  async process(job: Job<ExpireHoldJobData>): Promise<void> {
    if (job.name !== JOB_NAMES.EXPIRE_HOLD) return;
    this.logger.debug(`Expiring hold ${job.data.holdId} if still active`);
    await this.holdsService.expireIfStillActive(job.data.holdId);
  }
}
