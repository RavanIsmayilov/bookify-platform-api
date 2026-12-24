import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BookingStatus, HoldStatus } from '@prisma/client';
import { Queue } from 'bullmq';

import { AppConfig } from '../../config/configuration';
import { AUDIT_ACTIONS, CACHE_PREFIX, JOB_NAMES, QUEUE_NAMES } from '../../common/constants';
import {
  AppException,
  NotFoundAppException,
  SlotUnavailableException,
} from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { generateHoldToken } from '../../common/utils/token.util';
import { RedisService } from '../../infrastructure/cache/redis.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { lockStaffCalendar } from '../../infrastructure/database/staff-lock';
import { AuditLogService } from '../audit-logs/audit-log.service';

import { CreateHoldDto } from './dto/create-hold.dto';

@Injectable()
export class HoldsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly auditLogService: AuditLogService,
    private readonly configService: ConfigService<AppConfig, true>,
    @InjectQueue(QUEUE_NAMES.HOLD_EXPIRY) private readonly holdExpiryQueue: Queue,
  ) {}

  async create(
    organizationId: string,
    dto: CreateHoldDto,
    idempotencyKey?: string,
    actorId?: string,
  ) {
    if (idempotencyKey) {
      const existing = await this.prisma.bookingHold.findUnique({
        where: { organizationId_idempotencyKey: { organizationId, idempotencyKey } },
      });
      if (existing) {
        return existing;
      }
    }

    const { service, staffAssignment } = await this.assertBookable(
      organizationId,
      dto.branchId,
      dto.serviceId,
      dto.staffId,
    );

    const durationMinutes = staffAssignment?.durationOverrideMinutes ?? service.durationMinutes;
    const startAt = new Date(dto.startAt);
    const serviceEndAt = new Date(startAt.getTime() + durationMinutes * 60_000);
    const blockedFrom = new Date(startAt.getTime() - service.bufferBeforeMinutes * 60_000);
    const blockedUntil = new Date(serviceEndAt.getTime() + service.bufferAfterMinutes * 60_000);

    if (blockedFrom < new Date()) {
      throw new AppException(ErrorCode.VALIDATION_FAILED, 'Cannot create a hold in the past');
    }

    await this.assertNoConflict(dto.staffId, blockedFrom, blockedUntil);

    const holdTtlSeconds = this.configService.get('booking', { infer: true }).holdTtlSeconds;
    const expiresAt = new Date(Date.now() + holdTtlSeconds * 1000);

    const hold = await this.prisma.$transaction(async (tx) => {
      await lockStaffCalendar(tx, dto.staffId);
      return tx.bookingHold.create({
        data: {
          organizationId,
          branchId: dto.branchId,
          staffId: dto.staffId,
          serviceId: dto.serviceId,
          customerId: dto.customerId,
          startAt,
          blockedFrom,
          blockedUntil,
          token: generateHoldToken(),
          status: HoldStatus.ACTIVE,
          expiresAt,
          idempotencyKey,
        },
      });
    });

    await this.holdExpiryQueue.add(
      JOB_NAMES.EXPIRE_HOLD,
      { holdId: hold.id },
      { jobId: hold.id, delay: holdTtlSeconds * 1000, removeOnComplete: true, removeOnFail: true },
    );

    await this.invalidateAvailabilityCache(organizationId);

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.HOLD_CREATED,
      entityType: 'BookingHold',
      entityId: hold.id,
      newValues: { staffId: hold.staffId, startAt: hold.startAt },
    });

    return hold;
  }

  async findByToken(organizationId: string, token: string) {
    const hold = await this.prisma.bookingHold.findFirst({ where: { token, organizationId } });
    if (!hold) {
      throw new NotFoundAppException('BookingHold', token);
    }
    return hold;
  }

  async release(organizationId: string, id: string, actorId?: string): Promise<void> {
    const hold = await this.prisma.bookingHold.findFirst({ where: { id, organizationId } });
    if (!hold) {
      throw new NotFoundAppException('BookingHold', id);
    }

    if (hold.status !== HoldStatus.ACTIVE) {
      return;
    }

    await this.prisma.bookingHold.update({ where: { id }, data: { status: HoldStatus.RELEASED } });
    await this.holdExpiryQueue.remove(id);
    await this.invalidateAvailabilityCache(organizationId);

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.HOLD_RELEASED,
      entityType: 'BookingHold',
      entityId: id,
    });
  }

  async expireIfStillActive(holdId: string): Promise<void> {
    const hold = await this.prisma.bookingHold.findUnique({ where: { id: holdId } });
    if (!hold || hold.status !== HoldStatus.ACTIVE) {
      return;
    }

    await this.prisma.bookingHold.update({
      where: { id: holdId },
      data: { status: HoldStatus.EXPIRED },
    });
    await this.invalidateAvailabilityCache(hold.organizationId);
  }

  private async assertBookable(
    organizationId: string,
    branchId: string,
    serviceId: string,
    staffId: string,
  ) {
    const branch = await this.prisma.branch.findFirst({ where: { id: branchId, organizationId } });
    if (!branch || !branch.isActive) {
      throw new NotFoundAppException('Branch', branchId);
    }

    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, organizationId },
    });
    if (!service || !service.isActive) {
      throw new NotFoundAppException('Service', serviceId);
    }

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

    return { branch, service, staffAssignment: staff.serviceAssignments[0] };
  }

  private async assertNoConflict(
    staffId: string,
    blockedFrom: Date,
    blockedUntil: Date,
  ): Promise<void> {
    const [conflictingHold, conflictingBooking] = await Promise.all([
      this.prisma.bookingHold.findFirst({
        where: {
          staffId,
          status: HoldStatus.ACTIVE,
          blockedFrom: { lt: blockedUntil },
          blockedUntil: { gt: blockedFrom },
        },
      }),
      this.prisma.booking.findFirst({
        where: {
          staffId,
          status: { notIn: [BookingStatus.CANCELLED, BookingStatus.NO_SHOW] },
          blockedFrom: { lt: blockedUntil },
          blockedUntil: { gt: blockedFrom },
        },
      }),
    ]);

    if (conflictingHold || conflictingBooking) {
      throw new SlotUnavailableException();
    }
  }

  private async invalidateAvailabilityCache(organizationId: string): Promise<void> {
    await this.redisService.deleteByPattern(`${CACHE_PREFIX.AVAILABILITY}:${organizationId}:*`);
  }
}
