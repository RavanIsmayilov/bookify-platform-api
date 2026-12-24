import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Booking,
  BookingStatus,
  NotificationChannel,
  NotificationType,
  Payment,
} from '@prisma/client';
import { Queue } from 'bullmq';

import { AppConfig } from '../../config/configuration';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { toPaginatedResponse } from '../../common/utils/pagination.util';
import { PrismaService } from '../../infrastructure/database/prisma.service';

interface BookingLike extends Booking {
  customer: { firstName: string; lastName: string; email: string | null; phone: string | null };
  service: { name: string };
  staff: { displayName: string };
  branch: { name: string; timezone: string };
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<AppConfig, true>,
    @InjectQueue(QUEUE_NAMES.NOTIFICATIONS) private readonly notificationsQueue: Queue,
    @InjectQueue(QUEUE_NAMES.REMINDERS) private readonly remindersQueue: Queue,
  ) {}

  async listForUser(
    organizationId: string,
    userId: string,
    query: PaginationQueryDto & { unreadOnly?: boolean },
  ) {
    const where = {
      organizationId,
      recipientUserId: userId,
      isRead: query.unreadOnly ? false : undefined,
    };

    const [items, totalItems] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return toPaginatedResponse(items, totalItems, query.page, query.pageSize);
  }

  async markRead(organizationId: string, userId: string, id: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { id, organizationId, recipientUserId: userId },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async notifyBookingCreated(booking: BookingLike): Promise<void> {
    await this.enqueueCustomerNotification(
      booking,
      NotificationType.BOOKING_CREATED,
      `booking-created:${booking.id}`,
      'Booking received',
      `Hi ${booking.customer.firstName}, we received your booking ${booking.bookingNumber} for ${booking.service.name} with ${booking.staff.displayName} at ${booking.branch.name}.`,
    );
  }

  async notifyBookingConfirmed(booking: BookingLike): Promise<void> {
    await this.enqueueCustomerNotification(
      booking,
      NotificationType.BOOKING_CONFIRMED,
      `booking-confirmed:${booking.id}`,
      'Booking confirmed',
      `Hi ${booking.customer.firstName}, your booking ${booking.bookingNumber} is confirmed.`,
    );
  }

  async notifyBookingRescheduled(booking: BookingLike): Promise<void> {
    await this.enqueueCustomerNotification(
      booking,
      NotificationType.BOOKING_RESCHEDULED,
      `booking-rescheduled:${booking.id}:${booking.startAt.getTime()}`,
      'Booking rescheduled',
      `Hi ${booking.customer.firstName}, your booking ${booking.bookingNumber} was rescheduled to ${booking.startAt.toISOString()}.`,
    );
  }

  async notifyBookingCancelled(booking: BookingLike): Promise<void> {
    await this.enqueueCustomerNotification(
      booking,
      NotificationType.BOOKING_CANCELLED,
      `booking-cancelled:${booking.id}`,
      'Booking cancelled',
      `Hi ${booking.customer.firstName}, your booking ${booking.bookingNumber} has been cancelled.`,
    );
  }

  async notifyPaymentCompleted(payment: Payment, booking: BookingLike): Promise<void> {
    await this.enqueueCustomerNotification(
      booking,
      NotificationType.PAYMENT_COMPLETED,
      `payment-completed:${payment.id}`,
      'Payment received',
      `Hi ${booking.customer.firstName}, we received your payment of ${payment.amount} ${payment.currency} for booking ${booking.bookingNumber}.`,
    );
  }

  async notifyPaymentFailed(payment: Payment, booking: BookingLike): Promise<void> {
    await this.enqueueCustomerNotification(
      booking,
      NotificationType.PAYMENT_FAILED,
      `payment-failed:${payment.id}`,
      'Payment failed',
      `Hi ${booking.customer.firstName}, your payment for booking ${booking.bookingNumber} failed. Please try again.`,
    );
  }

  /**
   * Schedules reminder jobs for each configured offset (e.g. 24h and 1h
   * before the appointment). Job IDs are deterministic
   * (`reminder:<bookingId>:<offsetMinutes>`), so re-scheduling after a
   * reschedule is idempotent: BullMQ silently no-ops on a duplicate job ID.
   */
  async scheduleReminders(booking: Booking): Promise<void> {
    const offsets = this.configService.get('reminders', { infer: true }).offsetsMinutes;

    for (const offsetMinutes of offsets) {
      const reminderAt = booking.startAt.getTime() - offsetMinutes * 60_000;
      const delay = reminderAt - Date.now();
      if (delay <= 0) continue;

      await this.remindersQueue.add(
        JOB_NAMES.SEND_REMINDER,
        { bookingId: booking.id, offsetMinutes },
        {
          jobId: this.reminderJobId(booking.id, offsetMinutes),
          delay,
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
    }
  }

  async cancelReminders(bookingId: string): Promise<void> {
    const offsets = this.configService.get('reminders', { infer: true }).offsetsMinutes;
    await Promise.all(
      offsets.map((offsetMinutes) =>
        this.remindersQueue.remove(this.reminderJobId(bookingId, offsetMinutes)),
      ),
    );
  }

  async sendBookingReminder(bookingId: string): Promise<void> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { customer: true, service: true, staff: true, branch: true },
    });

    const terminalStatuses: BookingStatus[] = [
      BookingStatus.CANCELLED,
      BookingStatus.COMPLETED,
      BookingStatus.NO_SHOW,
    ];
    if (!booking || terminalStatuses.includes(booking.status)) {
      return;
    }

    await this.enqueueCustomerNotification(
      booking,
      NotificationType.BOOKING_REMINDER,
      `booking-reminder:${booking.id}:${booking.startAt.getTime()}`,
      'Upcoming appointment reminder',
      `Hi ${booking.customer.firstName}, this is a reminder for your appointment (${booking.bookingNumber}) for ${booking.service.name} on ${booking.startAt.toISOString()}.`,
    );
  }

  private async enqueueCustomerNotification(
    booking: BookingLike,
    type: NotificationType,
    dedupeKey: string,
    subject: string,
    body: string,
  ): Promise<void> {
    const existing = await this.prisma.notification.findUnique({
      where: { organizationId_dedupeKey: { organizationId: booking.organizationId, dedupeKey } },
    });
    if (existing) {
      this.logger.debug(`Skipping duplicate notification for dedupeKey=${dedupeKey}`);
      return;
    }

    const channel = booking.customer.email ? NotificationChannel.EMAIL : NotificationChannel.SMS;

    const notification = await this.prisma.notification.create({
      data: {
        organizationId: booking.organizationId,
        recipientCustomerId: booking.customerId,
        channel,
        type,
        subject,
        body,
        dedupeKey,
      },
    });

    await this.notificationsQueue.add(
      JOB_NAMES.SEND_NOTIFICATION,
      {
        notificationId: notification.id,
        recipient:
          channel === NotificationChannel.EMAIL ? booking.customer.email : booking.customer.phone,
      },
      {
        jobId: `notification-${notification.id}`,
        attempts: 5,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );
  }

  /** BullMQ rejects custom job IDs that contain a colon. */
  private reminderJobId(bookingId: string, offsetMinutes: number): string {
    return `reminder-${bookingId}-${offsetMinutes}`;
  }
}
