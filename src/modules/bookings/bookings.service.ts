import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BookingSource, BookingStatus, HoldStatus, Prisma } from '@prisma/client';
import { DateTime } from 'luxon';

import { AppConfig } from '../../config/configuration';
import { AUDIT_ACTIONS, CACHE_PREFIX } from '../../common/constants';
import {
  AppException,
  ConflictAppException,
  NotFoundAppException,
  OptimisticLockException,
  SlotUnavailableException,
} from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { toPaginatedResponse } from '../../common/utils/pagination.util';
import { generateBookingNumber } from '../../common/utils/token.util';
import { normalizeEmail, normalizePhone } from '../../common/utils/normalize.util';
import { RedisService } from '../../infrastructure/cache/redis.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { lockStaffCalendar } from '../../infrastructure/database/staff-lock';
import { AuditLogService } from '../audit-logs/audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';

import { assertTransitionAllowed, RESCHEDULABLE_STATUSES } from './booking-state-machine';
import { BookingQueryDto } from './dto/booking-query.dto';
import { CancelBookingDto } from './dto/cancel-booking.dto';
import { CreateBookingFromHoldDto } from './dto/create-booking-from-hold.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';

const BOOKING_NUMBER_MAX_ATTEMPTS = 5;

const bookingInclude = {
  branch: { select: { name: true, timezone: true } },
  service: { select: { name: true } },
  staff: { select: { displayName: true } },
  customer: { select: { firstName: true, lastName: true, email: true, phone: true } },
} satisfies Prisma.BookingInclude;

type BookingWithRelations = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly auditLogService: AuditLogService,
    private readonly notificationsService: NotificationsService,
    private readonly configService: ConfigService<AppConfig, true>,
  ) {}

  async list(organizationId: string, query: BookingQueryDto) {
    const where: Prisma.BookingWhereInput = {
      organizationId,
      status: query.status,
      branchId: query.branchId,
      staffId: query.staffId,
      customerId: query.customerId,
      startAt: {
        gte: query.from ? new Date(query.from) : undefined,
        lte: query.to ? new Date(query.to) : undefined,
      },
    };

    const [items, totalItems] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        orderBy: { [query.sortBy ?? 'startAt']: query.sortOrder },
        skip: query.skip,
        take: query.take,
        include: bookingInclude,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return toPaginatedResponse(items, totalItems, query.page, query.pageSize);
  }

  async findOne(organizationId: string, id: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, organizationId },
      include: { ...bookingInclude, history: { orderBy: { createdAt: 'asc' } } },
    });
    if (!booking) {
      throw new NotFoundAppException('Booking', id);
    }
    return booking;
  }

  async createDirect(
    organizationId: string,
    actorId: string,
    dto: CreateBookingDto,
    idempotencyKey?: string,
  ): Promise<BookingWithRelations> {
    if (idempotencyKey) {
      const existing = await this.prisma.booking.findUnique({
        where: { organizationId_idempotencyKey: { organizationId, idempotencyKey } },
        include: bookingInclude,
      });
      if (existing) return existing;
    }

    const { branch, service, staffAssignment, customer } = await this.assertBookable(
      organizationId,
      dto.branchId,
      dto.serviceId,
      dto.staffId,
      dto.customerId,
    );

    const timing = this.computeTiming(dto.startAt, service, staffAssignment);
    this.assertWithinPolicy(timing.startAt);
    await this.assertNoConflict(dto.staffId, timing.blockedFrom, timing.blockedUntil);

    const booking = await this.persistBooking({
      organizationId,
      branchId: dto.branchId,
      serviceId: dto.serviceId,
      staffId: dto.staffId,
      customerId: customer.id,
      createdById: actorId,
      source: BookingSource.ADMIN,
      status: BookingStatus.CONFIRMED,
      customerNotes: dto.customerNotes,
      internalNotes: dto.internalNotes,
      idempotencyKey,
      timing,
      price: staffAssignment?.priceOverride ?? service.price,
      currency: service.currency,
      timezone: branch.timezone,
    });

    await this.afterCreate(booking, actorId);
    return booking;
  }

  async createFromHold(
    organizationId: string,
    dto: CreateBookingFromHoldDto,
    source: BookingSource,
    idempotencyKey?: string,
  ): Promise<BookingWithRelations> {
    if (idempotencyKey) {
      const existing = await this.prisma.booking.findUnique({
        where: { organizationId_idempotencyKey: { organizationId, idempotencyKey } },
        include: bookingInclude,
      });
      if (existing) return existing;
    }

    const hold = await this.prisma.bookingHold.findFirst({
      where: { token: dto.holdToken, organizationId },
    });
    if (!hold) {
      throw new NotFoundAppException('BookingHold', dto.holdToken);
    }

    if (hold.status === HoldStatus.CONVERTED) {
      const existingBooking = await this.prisma.booking.findUnique({
        where: { holdId: hold.id },
        include: bookingInclude,
      });
      if (existingBooking) return existingBooking;
    }

    if (hold.status !== HoldStatus.ACTIVE) {
      throw new AppException(ErrorCode.HOLD_INVALID, 'This hold is no longer active', 409);
    }

    if (hold.expiresAt < new Date()) {
      throw new AppException(ErrorCode.HOLD_EXPIRED, 'This hold has expired', 409);
    }

    const [service, staffAssignment, branch] = await Promise.all([
      this.prisma.service.findUniqueOrThrow({ where: { id: hold.serviceId } }),
      this.prisma.staffServiceAssignment.findUnique({
        where: { staffId_serviceId: { staffId: hold.staffId, serviceId: hold.serviceId } },
      }),
      this.prisma.branch.findUniqueOrThrow({ where: { id: hold.branchId } }),
    ]);

    const customer = await this.resolveCustomer(organizationId, dto);
    const timing = {
      startAt: hold.startAt,
      serviceEndAt: new Date(
        hold.startAt.getTime() +
          (staffAssignment?.durationOverrideMinutes ?? service.durationMinutes) * 60_000,
      ),
      blockedFrom: hold.blockedFrom,
      blockedUntil: hold.blockedUntil,
    };

    // Atomically flip the hold ACTIVE -> CONVERTED. The WHERE guard makes this
    // a race-free conditional update: if two confirmation requests arrive
    // concurrently, only one UPDATE affects a row: the loser's `count` is 0
    // and it falls back to the idempotent "already converted" lookup below.
    const conversion = await this.prisma.bookingHold.updateMany({
      where: { id: hold.id, status: HoldStatus.ACTIVE },
      data: { status: HoldStatus.CONVERTED },
    });

    if (conversion.count === 0) {
      const existingBooking = await this.prisma.booking.findUnique({
        where: { holdId: hold.id },
        include: bookingInclude,
      });
      if (existingBooking) return existingBooking;
      throw new AppException(ErrorCode.HOLD_INVALID, 'This hold is no longer active', 409);
    }

    const booking = await this.persistBooking({
      organizationId,
      branchId: hold.branchId,
      serviceId: hold.serviceId,
      staffId: hold.staffId,
      customerId: customer.id,
      createdById: null,
      source,
      status: source === BookingSource.ADMIN ? BookingStatus.CONFIRMED : BookingStatus.PENDING,
      customerNotes: dto.customerNotes,
      idempotencyKey,
      holdId: hold.id,
      timing,
      price: staffAssignment?.priceOverride ?? service.price,
      currency: service.currency,
      timezone: branch.timezone,
    });

    await this.afterCreate(booking);
    return booking;
  }

  async confirm(
    organizationId: string,
    actorId: string | undefined,
    id: string,
  ): Promise<BookingWithRelations> {
    return this.transition(
      organizationId,
      actorId,
      id,
      BookingStatus.CONFIRMED,
      AUDIT_ACTIONS.BOOKING_CONFIRMED,
      () => ({
        confirmedAt: new Date(),
      }),
    );
  }

  async checkIn(
    organizationId: string,
    actorId: string,
    id: string,
  ): Promise<BookingWithRelations> {
    return this.transition(
      organizationId,
      actorId,
      id,
      BookingStatus.CHECKED_IN,
      AUDIT_ACTIONS.BOOKING_CHECKED_IN,
      () => ({
        checkedInAt: new Date(),
      }),
    );
  }

  async start(organizationId: string, actorId: string, id: string): Promise<BookingWithRelations> {
    return this.transition(
      organizationId,
      actorId,
      id,
      BookingStatus.IN_PROGRESS,
      AUDIT_ACTIONS.BOOKING_STARTED,
      () => ({}),
    );
  }

  async complete(
    organizationId: string,
    actorId: string,
    id: string,
  ): Promise<BookingWithRelations> {
    return this.transition(
      organizationId,
      actorId,
      id,
      BookingStatus.COMPLETED,
      AUDIT_ACTIONS.BOOKING_COMPLETED,
      () => ({
        completedAt: new Date(),
      }),
    );
  }

  async markNoShow(
    organizationId: string,
    actorId: string,
    id: string,
  ): Promise<BookingWithRelations> {
    return this.transition(
      organizationId,
      actorId,
      id,
      BookingStatus.NO_SHOW,
      AUDIT_ACTIONS.BOOKING_NO_SHOW,
      () => ({
        noShowAt: new Date(),
      }),
    );
  }

  async cancel(
    organizationId: string,
    actorId: string,
    id: string,
    dto: CancelBookingDto,
  ): Promise<BookingWithRelations> {
    const booking = await this.findOne(organizationId, id);
    assertTransitionAllowed(booking.status, BookingStatus.CANCELLED);

    const cancellationDeadlineHours = this.configService.get('booking', {
      infer: true,
    }).cancellationDeadlineHours;
    const deadline = DateTime.fromJSDate(booking.startAt).minus({
      hours: cancellationDeadlineHours,
    });
    if (DateTime.now() > deadline && booking.source !== BookingSource.ADMIN) {
      throw new AppException(
        ErrorCode.CANCELLATION_WINDOW_PASSED,
        `Bookings can only be cancelled up to ${cancellationDeadlineHours} hours before the appointment`,
        409,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.booking.updateMany({
        where: { id: booking.id, version: booking.version },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date(),
          cancellationReason: dto.reason,
          version: { increment: 1 },
        },
      });

      if (result.count === 0) {
        throw new OptimisticLockException('Booking');
      }

      await tx.bookingHistory.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: BookingStatus.CANCELLED,
          actorId,
          reason: dto.reason,
        },
      });

      return tx.booking.findUniqueOrThrow({ where: { id: booking.id }, include: bookingInclude });
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.BOOKING_CANCELLED,
      entityType: 'Booking',
      entityId: booking.id,
      previousValues: { status: booking.status },
      newValues: { status: updated.status, cancellationReason: dto.reason },
    });

    await this.notificationsService.notifyBookingCancelled(updated);
    await this.notificationsService.cancelReminders(updated.id);
    await this.invalidateAvailabilityCache(organizationId);

    return updated;
  }

  async reschedule(
    organizationId: string,
    actorId: string,
    id: string,
    dto: RescheduleBookingDto,
  ): Promise<BookingWithRelations> {
    const booking = await this.findOne(organizationId, id);

    if (booking.version !== dto.version) {
      throw new OptimisticLockException('Booking');
    }

    if (!RESCHEDULABLE_STATUSES.includes(booking.status)) {
      throw new AppException(
        ErrorCode.INVALID_STATE_TRANSITION,
        `Bookings in status ${booking.status} cannot be rescheduled`,
        409,
      );
    }

    const staffId = dto.newStaffId ?? booking.staffId;
    const { service, staffAssignment } = await this.assertBookable(
      organizationId,
      booking.branchId,
      booking.serviceId,
      staffId,
      booking.customerId,
    );

    const timing = this.computeTiming(dto.newStartAt, service, staffAssignment);
    this.assertWithinPolicy(timing.startAt);
    await this.assertNoConflict(staffId, timing.blockedFrom, timing.blockedUntil, booking.id);

    const updated = await this.prisma.$transaction(async (tx) => {
      await lockStaffCalendar(tx, staffId);
      const result = await tx.booking.updateMany({
        where: { id: booking.id, version: booking.version },
        data: {
          staffId,
          startAt: timing.startAt,
          serviceEndAt: timing.serviceEndAt,
          blockedFrom: timing.blockedFrom,
          blockedUntil: timing.blockedUntil,
          version: { increment: 1 },
        },
      });

      if (result.count === 0) {
        throw new OptimisticLockException('Booking');
      }

      await tx.bookingHistory.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: booking.status,
          actorId,
          reason: 'Rescheduled',
          metadata: { previousStartAt: booking.startAt, newStartAt: timing.startAt },
        },
      });

      return tx.booking.findUniqueOrThrow({ where: { id: booking.id }, include: bookingInclude });
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.BOOKING_RESCHEDULED,
      entityType: 'Booking',
      entityId: booking.id,
      previousValues: { startAt: booking.startAt, staffId: booking.staffId },
      newValues: { startAt: updated.startAt, staffId: updated.staffId },
    });

    await this.notificationsService.notifyBookingRescheduled(updated);
    await this.notificationsService.cancelReminders(updated.id);
    await this.notificationsService.scheduleReminders(updated);
    await this.invalidateAvailabilityCache(organizationId);

    return updated;
  }

  private async transition(
    organizationId: string,
    actorId: string | undefined,
    id: string,
    toStatus: BookingStatus,
    auditAction: string,
    timestampFields: (booking: BookingWithRelations) => Partial<Record<string, unknown>>,
  ): Promise<BookingWithRelations> {
    const booking = await this.findOne(organizationId, id);
    assertTransitionAllowed(booking.status, toStatus);

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.booking.updateMany({
        where: { id: booking.id, version: booking.version },
        data: {
          status: toStatus,
          version: { increment: 1 },
          ...timestampFields(booking),
        },
      });

      if (result.count === 0) {
        throw new OptimisticLockException('Booking');
      }

      await tx.bookingHistory.create({
        data: { bookingId: booking.id, fromStatus: booking.status, toStatus, actorId },
      });

      return tx.booking.findUniqueOrThrow({ where: { id: booking.id }, include: bookingInclude });
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: auditAction,
      entityType: 'Booking',
      entityId: booking.id,
      previousValues: { status: booking.status },
      newValues: { status: updated.status },
    });

    if (toStatus === BookingStatus.CONFIRMED) {
      await this.notificationsService.notifyBookingConfirmed(updated);
    }

    return updated;
  }

  private async persistBooking(input: {
    organizationId: string;
    branchId: string;
    serviceId: string;
    staffId: string;
    customerId: string;
    createdById: string | null;
    source: BookingSource;
    status: BookingStatus;
    customerNotes?: string;
    internalNotes?: string;
    idempotencyKey?: string;
    holdId?: string;
    timing: { startAt: Date; serviceEndAt: Date; blockedFrom: Date; blockedUntil: Date };
    price: Prisma.Decimal | number;
    currency: string;
    timezone: string;
  }): Promise<BookingWithRelations> {
    let attempt = 0;
    let lastError: unknown;

    while (attempt < BOOKING_NUMBER_MAX_ATTEMPTS) {
      attempt += 1;
      try {
        return await this.prisma.$transaction(async (tx) => {
          await lockStaffCalendar(tx, input.staffId);
          const booking = await tx.booking.create({
            data: {
              organizationId: input.organizationId,
              branchId: input.branchId,
              serviceId: input.serviceId,
              staffId: input.staffId,
              customerId: input.customerId,
              createdById: input.createdById,
              source: input.source,
              status: input.status,
              bookingNumber: generateBookingNumber(),
              startAt: input.timing.startAt,
              serviceEndAt: input.timing.serviceEndAt,
              blockedFrom: input.timing.blockedFrom,
              blockedUntil: input.timing.blockedUntil,
              timezone: input.timezone,
              customerNotes: input.customerNotes,
              internalNotes: input.internalNotes,
              price: input.price,
              currency: input.currency,
              idempotencyKey: input.idempotencyKey,
              holdId: input.holdId,
              confirmedAt: input.status === BookingStatus.CONFIRMED ? new Date() : undefined,
            },
            include: bookingInclude,
          });

          await tx.bookingHistory.create({
            data: {
              bookingId: booking.id,
              fromStatus: null,
              toStatus: booking.status,
              actorId: input.createdById,
            },
          });

          return booking;
        });
      } catch (error) {
        lastError = error;
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002' &&
          (error.meta?.target as string[] | undefined)?.includes('bookingNumber')
        ) {
          continue;
        }
        if (
          (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') ||
          (error instanceof Prisma.PrismaClientUnknownRequestError &&
            /exclusion constraint/i.test(error.message))
        ) {
          throw new SlotUnavailableException();
        }
        throw error;
      }
    }

    this.logger.error('Exhausted booking number generation attempts', lastError as Error);
    throw new ConflictAppException('Could not generate a unique booking number, please retry');
  }

  private async afterCreate(booking: BookingWithRelations, actorId?: string): Promise<void> {
    await this.auditLogService.record({
      organizationId: booking.organizationId,
      actorId,
      action: AUDIT_ACTIONS.BOOKING_CREATED,
      entityType: 'Booking',
      entityId: booking.id,
      newValues: { bookingNumber: booking.bookingNumber, startAt: booking.startAt },
    });

    await this.notificationsService.notifyBookingCreated(booking);
    await this.notificationsService.scheduleReminders(booking);
    await this.invalidateAvailabilityCache(booking.organizationId);
  }

  private computeTiming(
    startAtIso: string,
    service: { durationMinutes: number; bufferBeforeMinutes: number; bufferAfterMinutes: number },
    staffAssignment: { durationOverrideMinutes: number | null } | null,
  ) {
    const startAt = new Date(startAtIso);
    const durationMinutes = staffAssignment?.durationOverrideMinutes ?? service.durationMinutes;
    const serviceEndAt = new Date(startAt.getTime() + durationMinutes * 60_000);
    const blockedFrom = new Date(startAt.getTime() - service.bufferBeforeMinutes * 60_000);
    const blockedUntil = new Date(serviceEndAt.getTime() + service.bufferAfterMinutes * 60_000);
    return { startAt, serviceEndAt, blockedFrom, blockedUntil };
  }

  private assertWithinPolicy(startAt: Date): void {
    const booking = this.configService.get('booking', { infer: true });
    const earliest = DateTime.now().plus({ minutes: booking.minBookingNoticeMinutes });
    const latest = DateTime.now().plus({ days: booking.maxAdvanceBookingDays });
    const start = DateTime.fromJSDate(startAt);

    if (start < earliest) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        `Bookings require at least ${booking.minBookingNoticeMinutes} minutes of notice`,
      );
    }
    if (start > latest) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        `Bookings cannot be made more than ${booking.maxAdvanceBookingDays} days in advance`,
      );
    }
  }

  private async assertNoConflict(
    staffId: string,
    blockedFrom: Date,
    blockedUntil: Date,
    excludeBookingId?: string,
  ): Promise<void> {
    const conflict = await this.prisma.booking.findFirst({
      where: {
        staffId,
        id: excludeBookingId ? { not: excludeBookingId } : undefined,
        status: { notIn: [BookingStatus.CANCELLED, BookingStatus.NO_SHOW] },
        blockedFrom: { lt: blockedUntil },
        blockedUntil: { gt: blockedFrom },
      },
    });
    if (conflict) {
      throw new SlotUnavailableException();
    }
  }

  private async assertBookable(
    organizationId: string,
    branchId: string,
    serviceId: string,
    staffId: string,
    customerId: string,
  ) {
    const branch = await this.prisma.branch.findFirst({ where: { id: branchId, organizationId } });
    if (!branch || !branch.isActive) throw new NotFoundAppException('Branch', branchId);

    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, organizationId },
    });
    if (!service || !service.isActive) throw new NotFoundAppException('Service', serviceId);

    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, organizationId },
    });
    if (!customer) throw new NotFoundAppException('Customer', customerId);

    const staff = await this.prisma.staffProfile.findFirst({
      where: { id: staffId, organizationId, isBookable: true, user: { isActive: true } },
      include: {
        branchAssignments: { where: { branchId } },
        serviceAssignments: { where: { serviceId } },
      },
    });

    if (!staff || staff.branchAssignments.length === 0 || staff.serviceAssignments.length === 0) {
      throw new AppException(
        ErrorCode.STAFF_NOT_QUALIFIED,
        'This staff member is not qualified to perform this service at this branch',
      );
    }

    return { branch, service, staffAssignment: staff.serviceAssignments[0], customer };
  }

  private async resolveCustomer(organizationId: string, dto: CreateBookingFromHoldDto) {
    if (dto.customerId) {
      const customer = await this.prisma.customer.findFirst({
        where: { id: dto.customerId, organizationId },
      });
      if (!customer) throw new NotFoundAppException('Customer', dto.customerId);
      return customer;
    }

    if (!dto.firstName || !dto.lastName) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        'firstName and lastName are required when customerId is not provided',
      );
    }

    const normalizedEmail = normalizeEmail(dto.email);
    if (normalizedEmail) {
      const existing = await this.prisma.customer.findUnique({
        where: { organizationId_normalizedEmail: { organizationId, normalizedEmail } },
      });
      if (existing) return existing;
    }

    return this.prisma.customer.create({
      data: {
        organizationId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        normalizedEmail,
        phone: dto.phone,
        normalizedPhone: normalizePhone(dto.phone),
      },
    });
  }

  private async invalidateAvailabilityCache(organizationId: string): Promise<void> {
    await this.redisService.deleteByPattern(`${CACHE_PREFIX.AVAILABILITY}:${organizationId}:*`);
  }
}
