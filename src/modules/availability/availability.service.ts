import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BookingStatus, HoldStatus, ScheduleExceptionType } from '@prisma/client';
import { DateTime } from 'luxon';

import { AppConfig } from '../../config/configuration';
import { AppException, NotFoundAppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { CACHE_PREFIX } from '../../common/constants';
import { RedisService } from '../../infrastructure/cache/redis.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';

import { calculateAvailability } from './availability-calculator';
import { AvailabilityDateGroup, StaffCandidate } from './availability.types';
import { AvailabilityQueryDto } from './dto/availability-query.dto';

const AVAILABILITY_CACHE_TTL_SECONDS = 30;

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService<AppConfig, true>,
  ) {}

  async getAvailability(
    organizationId: string,
    query: AvailabilityQueryDto,
  ): Promise<AvailabilityDateGroup[]> {
    const branch = await this.prisma.branch.findFirst({
      where: { id: query.branchId, organizationId },
    });
    if (!branch || !branch.isActive) {
      throw new NotFoundAppException('Branch', query.branchId);
    }

    const service = await this.prisma.service.findFirst({
      where: { id: query.serviceId, organizationId },
      include: { branchAssignments: { where: { branchId: query.branchId } } },
    });
    if (!service || !service.isActive) {
      throw new NotFoundAppException('Service', query.serviceId);
    }
    if (service.branchAssignments.length === 0) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        'This service is not offered at the selected branch',
      );
    }

    const responseTimezone = query.timezone ?? branch.timezone;
    const cacheKey = this.buildCacheKey(organizationId, query);
    const cached = await this.redisService.getJson<AvailabilityDateGroup[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const staffProfiles = await this.prisma.staffProfile.findMany({
      where: {
        organizationId,
        isBookable: true,
        user: { isActive: true },
        id: query.staffId ? query.staffId : undefined,
        branchAssignments: { some: { branchId: query.branchId } },
        serviceAssignments: { some: { serviceId: query.serviceId } },
      },
      include: {
        serviceAssignments: { where: { serviceId: query.serviceId } },
      },
    });

    if (staffProfiles.length === 0) {
      return [];
    }

    const staffCandidates: StaffCandidate[] = staffProfiles.map((staff) => {
      const override = staff.serviceAssignments[0];
      return {
        staffId: staff.id,
        displayName: staff.displayName,
        durationMinutes: override?.durationOverrideMinutes ?? service.durationMinutes,
        bufferBeforeMinutes: service.bufferBeforeMinutes,
        bufferAfterMinutes: service.bufferAfterMinutes,
      };
    });

    const staffIds = staffCandidates.map((staff) => staff.staffId);
    const rangeStartUtc = DateTime.fromISO(query.dateFrom, { zone: responseTimezone })
      .startOf('day')
      .toUTC()
      .toJSDate();
    const rangeEndUtc = DateTime.fromISO(query.dateTo, { zone: responseTimezone })
      .endOf('day')
      .toUTC()
      .toJSDate();

    const [weeklySchedules, exceptions, bookings, holds] = await Promise.all([
      this.prisma.weeklySchedule.findMany({
        where: {
          organizationId,
          staffId: { in: staffIds },
          branchId: query.branchId,
          effectiveFrom: { lte: new Date(query.dateTo) },
          OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: new Date(query.dateFrom) } }],
        },
      }),
      this.prisma.scheduleException.findMany({
        where: {
          organizationId,
          startAt: { lt: rangeEndUtc },
          endAt: { gt: rangeStartUtc },
          OR: [
            { staffId: { in: staffIds } },
            { branchId: query.branchId },
            { type: ScheduleExceptionType.ORGANIZATION_HOLIDAY, branchId: null },
          ],
        },
      }),
      this.prisma.booking.findMany({
        where: {
          organizationId,
          staffId: { in: staffIds },
          status: { notIn: [BookingStatus.CANCELLED, BookingStatus.NO_SHOW] },
          blockedFrom: { lt: rangeEndUtc },
          blockedUntil: { gt: rangeStartUtc },
        },
        select: { staffId: true, blockedFrom: true, blockedUntil: true },
      }),
      this.prisma.bookingHold.findMany({
        where: {
          organizationId,
          staffId: { in: staffIds },
          status: HoldStatus.ACTIVE,
          expiresAt: { gt: new Date() },
          blockedFrom: { lt: rangeEndUtc },
          blockedUntil: { gt: rangeStartUtc },
        },
        select: { staffId: true, blockedFrom: true, blockedUntil: true },
      }),
    ]);

    const booking = this.configService.get('booking', { infer: true });

    const groups = calculateAvailability({
      branchTimezone: responseTimezone,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      slotIntervalMinutes: booking.defaultSlotIntervalMinutes,
      minBookingNoticeMinutes: booking.minBookingNoticeMinutes,
      maxAdvanceBookingDays: booking.maxAdvanceBookingDays,
      now: new Date(),
      staffCandidates,
      weeklySchedules,
      staffExceptions: exceptions.filter((exception) => exception.staffId !== null),
      branchExceptions: exceptions.filter((exception) => exception.staffId === null),
      blockedWindows: [...bookings, ...holds],
    });

    await this.redisService.setJson(cacheKey, groups, AVAILABILITY_CACHE_TTL_SECONDS);
    return groups;
  }

  private buildCacheKey(organizationId: string, query: AvailabilityQueryDto): string {
    return [
      CACHE_PREFIX.AVAILABILITY,
      organizationId,
      query.branchId,
      query.serviceId,
      query.staffId ?? 'any',
      query.dateFrom,
      query.dateTo,
      query.timezone ?? 'branch',
    ].join(':');
  }
}
