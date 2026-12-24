import { Processor } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { NotificationChannel, NotificationStatus } from '@prisma/client';
import { Job } from 'bullmq';

import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  EMAIL_PROVIDER,
  EmailProvider,
  SMS_PROVIDER,
  SmsProvider,
} from '../../infrastructure/notifications/notification-provider.interface';

import { InstrumentedProcessor } from './instrumented.processor';

interface SendNotificationJobData {
  notificationId: string;
  recipient: string | null;
}

@Processor(QUEUE_NAMES.NOTIFICATIONS)
export class NotificationDeliveryProcessor extends InstrumentedProcessor {
  private readonly logger = new Logger(NotificationDeliveryProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(EMAIL_PROVIDER) private readonly emailProvider: EmailProvider,
    @Inject(SMS_PROVIDER) private readonly smsProvider: SmsProvider,
  ) {
    super();
  }

  async process(job: Job<SendNotificationJobData>): Promise<void> {
    if (job.name !== JOB_NAMES.SEND_NOTIFICATION) return;

    const notification = await this.prisma.notification.findUnique({
      where: { id: job.data.notificationId },
    });
    if (!notification) {
      this.logger.warn(`Notification ${job.data.notificationId} no longer exists, skipping`);
      return;
    }

    if (notification.status === NotificationStatus.SENT) {
      return;
    }

    const attemptNumber = job.attemptsMade + 1;

    try {
      if (!job.data.recipient) {
        throw new Error('No recipient address available for this notification');
      }

      if (notification.channel === NotificationChannel.EMAIL) {
        await this.emailProvider.send({
          to: job.data.recipient,
          subject: notification.subject ?? 'Notification',
          body: notification.body,
        });
      } else if (notification.channel === NotificationChannel.SMS) {
        await this.smsProvider.send({ to: job.data.recipient, body: notification.body });
      }

      await this.prisma.$transaction([
        this.prisma.notification.update({
          where: { id: notification.id },
          data: { status: NotificationStatus.SENT },
        }),
        this.prisma.notificationAttempt.create({
          data: { notificationId: notification.id, attemptNumber, success: true },
        }),
      ]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown delivery error';

      await this.prisma.$transaction([
        this.prisma.notification.update({
          where: { id: notification.id },
          data: { status: NotificationStatus.FAILED },
        }),
        this.prisma.notificationAttempt.create({
          data: {
            notificationId: notification.id,
            attemptNumber,
            success: false,
            errorMessage: message,
          },
        }),
      ]);

      throw error;
    }
  }
}
