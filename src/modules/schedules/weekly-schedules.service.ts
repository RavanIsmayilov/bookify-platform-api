import { Injectable } from '@nestjs/common';

import { AUDIT_ACTIONS } from '../../common/constants';
import { AppException, NotFoundAppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { parseLocalTimeToMinutes } from '../../common/utils/timezone.util';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from '../audit-logs/audit-log.service';

import { CreateWeeklyScheduleDto } from './dto/create-weekly-schedule.dto';

@Injectable()
export class WeeklySchedulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async list(organizationId: string, staffId?: string, branchId?: string) {
    return this.prisma.weeklySchedule.findMany({
      where: { organizationId, staffId, branchId },
      orderBy: [{ dayOfWeek: 'asc' }, { startLocalTime: 'asc' }],
    });
  }

  async create(organizationId: string, actorId: string, dto: CreateWeeklyScheduleDto) {
    await this.assertStaffAndBranchBelongToOrg(organizationId, dto.staffId, dto.branchId);
    this.assertValidTimeRange(dto.startLocalTime, dto.endLocalTime);
    if (dto.effectiveUntil && dto.effectiveUntil < dto.effectiveFrom) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        'effectiveUntil must be after effectiveFrom',
      );
    }

    await this.assertNoOverlap(dto);

    const schedule = await this.prisma.weeklySchedule.create({
      data: {
        organizationId,
        staffId: dto.staffId,
        branchId: dto.branchId,
        dayOfWeek: dto.dayOfWeek,
        startLocalTime: dto.startLocalTime,
        endLocalTime: dto.endLocalTime,
        effectiveFrom: new Date(dto.effectiveFrom),
        effectiveUntil: dto.effectiveUntil ? new Date(dto.effectiveUntil) : null,
      },
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.SCHEDULE_CREATED,
      entityType: 'WeeklySchedule',
      entityId: schedule.id,
      newValues: { staffId: schedule.staffId, dayOfWeek: schedule.dayOfWeek },
    });

    return schedule;
  }

  async remove(organizationId: string, actorId: string, id: string): Promise<void> {
    const schedule = await this.prisma.weeklySchedule.findFirst({ where: { id, organizationId } });
    if (!schedule) {
      throw new NotFoundAppException('WeeklySchedule', id);
    }

    await this.prisma.weeklySchedule.delete({ where: { id } });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.SCHEDULE_DELETED,
      entityType: 'WeeklySchedule',
      entityId: id,
      previousValues: { staffId: schedule.staffId, dayOfWeek: schedule.dayOfWeek },
    });
  }

  private assertValidTimeRange(start: string, end: string): void {
    if (parseLocalTimeToMinutes(start) >= parseLocalTimeToMinutes(end)) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        'startLocalTime must be before endLocalTime',
      );
    }
  }

  private async assertNoOverlap(dto: CreateWeeklyScheduleDto): Promise<void> {
    const candidates = await this.prisma.weeklySchedule.findMany({
      where: {
        staffId: dto.staffId,
        branchId: dto.branchId,
        dayOfWeek: dto.dayOfWeek,
        effectiveFrom: dto.effectiveUntil ? { lte: new Date(dto.effectiveUntil) } : undefined,
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: new Date(dto.effectiveFrom) } }],
      },
    });

    const newStart = parseLocalTimeToMinutes(dto.startLocalTime);
    const newEnd = parseLocalTimeToMinutes(dto.endLocalTime);

    const hasOverlap = candidates.some((candidate) => {
      const existingStart = parseLocalTimeToMinutes(candidate.startLocalTime);
      const existingEnd = parseLocalTimeToMinutes(candidate.endLocalTime);
      return newStart < existingEnd && existingStart < newEnd;
    });

    if (hasOverlap) {
      throw new AppException(
        ErrorCode.CONFLICT,
        'This weekly schedule interval overlaps with an existing interval for the same staff member, branch, and day',
      );
    }
  }

  private async assertStaffAndBranchBelongToOrg(
    organizationId: string,
    staffId: string,
    branchId: string,
  ): Promise<void> {
    const [staff, branch] = await Promise.all([
      this.prisma.staffProfile.findFirst({ where: { id: staffId, organizationId } }),
      this.prisma.branch.findFirst({ where: { id: branchId, organizationId } }),
    ]);
    if (!staff) throw new NotFoundAppException('StaffProfile', staffId);
    if (!branch) throw new NotFoundAppException('Branch', branchId);
  }
}
