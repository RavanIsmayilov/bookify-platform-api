import { Processor } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';

import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants';
import { NotificationsService } from '../../modules/notifications/notifications.service';

import { InstrumentedProcessor } from './instrumented.processor';

interface SendReminderJobData {
  bookingId: string;
  offsetMinutes: number;
}

@Processor(QUEUE_NAMES.REMINDERS)
export class ReminderProcessor extends InstrumentedProcessor {
  private readonly logger = new Logger(ReminderProcessor.name);

  constructor(private readonly notificationsService: NotificationsService) {
    super();
  }

  async process(job: Job<SendReminderJobData>): Promise<void> {
    if (job.name !== JOB_NAMES.SEND_REMINDER) return;
    this.logger.debug(
      `Processing reminder for booking ${job.data.bookingId} (offset ${job.data.offsetMinutes}m)`,
    );
    await this.notificationsService.sendBookingReminder(job.data.bookingId);
  }
}
