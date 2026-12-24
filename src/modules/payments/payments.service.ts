import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  BookingStatus,
  PaymentEventType,
  PaymentProvider,
  PaymentStatus,
  Prisma,
} from '@prisma/client';

import { AUDIT_ACTIONS } from '../../common/constants';
import {
  AppException,
  ConflictAppException,
  NotFoundAppException,
} from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { toDecimal } from '../../common/utils/money.util';
import {
  PAYMENT_PROVIDER,
  PaymentProviderPort,
} from '../../infrastructure/payments/payment-provider.interface';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from '../audit-logs/audit-log.service';
import { BookingsService } from '../bookings/bookings.service';
import { NotificationsService } from '../notifications/notifications.service';

import { CreatePaymentIntentDto } from './dto/create-payment-intent.dto';
import { PaymentWebhookDto } from './dto/payment-webhook.dto';
import { RefundPaymentDto } from './dto/refund-payment.dto';

const bookingWithRelationsInclude = {
  customer: true,
  service: { select: { name: true } },
  staff: { select: { displayName: true } },
  branch: { select: { name: true, timezone: true } },
} satisfies Prisma.BookingInclude;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_PROVIDER) private readonly paymentProvider: PaymentProviderPort,
    private readonly auditLogService: AuditLogService,
    private readonly notificationsService: NotificationsService,
    private readonly bookingsService: BookingsService,
  ) {}

  async createIntent(
    organizationId: string,
    actorId: string,
    dto: CreatePaymentIntentDto,
    idempotencyKey?: string,
  ) {
    if (idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({
        where: { organizationId_idempotencyKey: { organizationId, idempotencyKey } },
      });
      if (existing) return existing;
    }

    const booking = await this.prisma.booking.findFirst({
      where: { id: dto.bookingId, organizationId },
    });
    if (!booking) {
      throw new NotFoundAppException('Booking', dto.bookingId);
    }

    const existingActivePayment = await this.prisma.payment.findFirst({
      where: {
        bookingId: booking.id,
        status: { in: [PaymentStatus.PENDING, PaymentStatus.AUTHORIZED, PaymentStatus.PAID] },
      },
    });
    if (existingActivePayment) {
      throw new ConflictAppException(
        'This booking already has an active or completed payment',
        ErrorCode.CONFLICT,
      );
    }

    const key = idempotencyKey ?? `${booking.id}:${Date.now()}`;
    const result = await this.paymentProvider.createIntent({
      amount: booking.price,
      currency: booking.currency,
      bookingId: booking.id,
      idempotencyKey: key,
    });

    const payment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          organizationId,
          bookingId: booking.id,
          provider: PaymentProvider.FAKE,
          providerReference: result.providerReference,
          amount: booking.price,
          currency: booking.currency,
          status: result.status === 'authorized' ? PaymentStatus.AUTHORIZED : PaymentStatus.FAILED,
          idempotencyKey: key,
          authorizedAt: result.status === 'authorized' ? new Date() : undefined,
        },
      });

      await tx.paymentEvent.create({
        data: {
          paymentId: created.id,
          type: PaymentEventType.INTENT_CREATED,
          payload: { providerReference: result.providerReference },
        },
      });

      return created;
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.PAYMENT_INTENT_CREATED,
      entityType: 'Payment',
      entityId: payment.id,
      newValues: { status: payment.status, amount: payment.amount.toString() },
    });

    return payment;
  }

  /** Dev-only helper: generates and immediately submits a success webhook, as a real gateway would asynchronously. */
  async simulateSuccess(organizationId: string, paymentId: string) {
    const payment = await this.getOwnedPayment(organizationId, paymentId);
    const envelope = await this.paymentProvider.simulateSuccess(payment.providerReference);
    return this.processWebhookEnvelope(envelope);
  }

  async simulateFailure(organizationId: string, paymentId: string) {
    const payment = await this.getOwnedPayment(organizationId, paymentId);
    const envelope = await this.paymentProvider.simulateFailure(payment.providerReference);
    return this.processWebhookEnvelope(envelope);
  }

  async handleWebhook(dto: PaymentWebhookDto) {
    const rawPayload = JSON.stringify(dto.payload);
    if (!this.paymentProvider.verifyWebhookSignature(rawPayload, dto.signature)) {
      throw new AppException(ErrorCode.VALIDATION_FAILED, 'Invalid webhook signature', 400);
    }

    return this.processWebhookEnvelope({
      eventId: dto.eventId,
      type: dto.type,
      providerReference: dto.providerReference,
      payload: dto.payload,
    });
  }

  async refund(organizationId: string, actorId: string, paymentId: string, dto: RefundPaymentDto) {
    const payment = await this.getOwnedPayment(organizationId, paymentId);

    if (
      payment.status !== PaymentStatus.PAID &&
      payment.status !== PaymentStatus.PARTIALLY_REFUNDED
    ) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        'Only paid payments can be refunded',
        409,
      );
    }

    const remaining = toDecimal(payment.amount).minus(toDecimal(payment.refundedAmount));
    const refundAmount = dto.amount ? toDecimal(dto.amount) : remaining;

    if (refundAmount.greaterThan(remaining)) {
      throw new AppException(
        ErrorCode.PAYMENT_INVALID_AMOUNT,
        'Refund amount cannot exceed the remaining paid balance',
        400,
      );
    }

    const providerResult = await this.paymentProvider.refund(
      payment.providerReference,
      refundAmount,
      payment.currency,
    );
    const newRefundedTotal = toDecimal(payment.refundedAmount).plus(refundAmount);
    const isFullyRefunded = newRefundedTotal.greaterThanOrEqualTo(toDecimal(payment.amount));

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.payment.update({
        where: { id: payment.id },
        data: {
          refundedAmount: newRefundedTotal,
          status: isFullyRefunded ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED,
          refundedAt: new Date(),
        },
      });

      await tx.paymentEvent.create({
        data: {
          paymentId: payment.id,
          type: PaymentEventType.REFUNDED,
          payload: {
            providerReference: providerResult.providerReference,
            amount: refundAmount.toString(),
          },
        },
      });

      return result;
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.PAYMENT_REFUNDED,
      entityType: 'Payment',
      entityId: payment.id,
      newValues: { status: updated.status, refundedAmount: updated.refundedAmount.toString() },
    });

    return updated;
  }

  async findOne(organizationId: string, id: string) {
    return this.getOwnedPayment(organizationId, id);
  }

  private async getOwnedPayment(organizationId: string, id: string) {
    const payment = await this.prisma.payment.findFirst({ where: { id, organizationId } });
    if (!payment) {
      throw new NotFoundAppException('Payment', id);
    }
    return payment;
  }

  private async processWebhookEnvelope(envelope: {
    eventId: string;
    type: 'payment.succeeded' | 'payment.failed' | 'payment.refunded';
    providerReference: string;
    payload: Record<string, unknown>;
  }) {
    const payment = await this.prisma.payment.findFirst({
      where: { providerReference: envelope.providerReference },
    });
    if (!payment) {
      throw new NotFoundAppException('Payment', envelope.providerReference);
    }

    try {
      await this.prisma.paymentEvent.create({
        data: {
          paymentId: payment.id,
          type: PaymentEventType.WEBHOOK_RECEIVED,
          payload: envelope.payload as Prisma.InputJsonValue,
          webhookEventId: envelope.eventId,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        this.logger.warn(`Duplicate webhook event ignored: ${envelope.eventId}`);
        return payment;
      }
      throw error;
    }

    if (envelope.type === 'payment.succeeded') {
      const updated = await this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.PAID, capturedAt: new Date() },
      });

      const booking = await this.prisma.booking.findUniqueOrThrow({
        where: { id: payment.bookingId },
        include: bookingWithRelationsInclude,
      });

      if (booking.status === BookingStatus.PENDING) {
        await this.bookingsService.confirm(booking.organizationId, undefined, booking.id);
      }

      await this.notificationsService.notifyPaymentCompleted(updated, booking);
      return updated;
    }

    if (envelope.type === 'payment.failed') {
      const updated = await this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.FAILED },
      });

      const booking = await this.prisma.booking.findUniqueOrThrow({
        where: { id: payment.bookingId },
        include: bookingWithRelationsInclude,
      });

      await this.notificationsService.notifyPaymentFailed(updated, booking);
      return updated;
    }

    return payment;
  }
}
