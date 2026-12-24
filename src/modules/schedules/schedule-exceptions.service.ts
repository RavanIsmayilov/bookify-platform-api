import { Injectable } from '@nestjs/common';
import { ScheduleExceptionType } from '@prisma/client';

import { AUDIT_ACTIONS } from '../../common/constants';
import { AppException, NotFoundAppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from '../audit-logs/audit-log.service';

import { CreateScheduleExceptionDto } from './dto/create-schedule-exception.dto';

const STAFF_SCOPED_TYPES: ScheduleExceptionType[] = [
  ScheduleExceptionType.DAY_OFF,
  ScheduleExceptionType.CUSTOM_WORKING_INTERVAL,
  ScheduleExceptionType.BREAK,
  ScheduleExceptionType.VACATION,
];

const BRANCH_SCOPED_TYPES: ScheduleExceptionType[] = [
  ScheduleExceptionType.BRANCH_CLOSURE,
  ScheduleExceptionType.ORGANIZATION_HOLIDAY,
];

@Injectable()
export class ScheduleExceptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async list(organizationId: string, staffId?: string, branchId?: string) {
    return this.prisma.scheduleException.findMany({
      where: { organizationId, staffId, branchId },
      orderBy: { startAt: 'desc' },
    });
  }

  async create(organizationId: string, actorId: string, dto: CreateScheduleExceptionDto) {
    if (new Date(dto.startAt) >= new Date(dto.endAt)) {
      throw new AppException(ErrorCode.VALIDATION_FAILED, 'startAt must be before endAt');
    }

    if (STAFF_SCOPED_TYPES.includes(dto.type) && !dto.staffId) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        `staffId is required for exception type ${dto.type}`,
      );
    }

    if (BRANCH_SCOPED_TYPES.includes(dto.type) && !dto.branchId) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        `branchId is required for exception type ${dto.type}`,
      );
    }

    if (dto.staffId) {
      const staff = await this.prisma.staffProfile.findFirst({
        where: { id: dto.staffId, organizationId },
      });
      if (!staff) throw new NotFoundAppException('StaffProfile', dto.staffId);
    }

    if (dto.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: { id: dto.branchId, organizationId },
      });
      if (!branch) throw new NotFoundAppException('Branch', dto.branchId);
    }

    const exception = await this.prisma.scheduleException.create({
      data: {
        organizationId,
        staffId: dto.staffId,
        branchId: dto.branchId,
        type: dto.type,
        startAt: new Date(dto.startAt),
        endAt: new Date(dto.endAt),
        reason: dto.reason,
      },
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.SCHEDULE_EXCEPTION_CREATED,
      entityType: 'ScheduleException',
      entityId: exception.id,
      newValues: { type: exception.type, startAt: exception.startAt, endAt: exception.endAt },
    });

    return exception;
  }

  async remove(organizationId: string, actorId: string, id: string): Promise<void> {
    const exception = await this.prisma.scheduleException.findFirst({
      where: { id, organizationId },
    });
    if (!exception) {
      throw new NotFoundAppException('ScheduleException', id);
    }

    await this.prisma.scheduleException.delete({ where: { id } });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.SCHEDULE_EXCEPTION_DELETED,
      entityType: 'ScheduleException',
      entityId: id,
      previousValues: { type: exception.type },
    });
  }
}
