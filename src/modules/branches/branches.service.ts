import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { AUDIT_ACTIONS } from '../../common/constants';
import {
  AppException,
  ConflictAppException,
  NotFoundAppException,
} from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { isValidIanaTimezone } from '../../common/utils/timezone.util';
import { toPaginatedResponse } from '../../common/utils/pagination.util';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from '../audit-logs/audit-log.service';

import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

@Injectable()
export class BranchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async list(organizationId: string, query: PaginationQueryDto & { isActive?: boolean }) {
    const where: Prisma.BranchWhereInput = {
      organizationId,
      isActive: query.isActive,
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { code: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, totalItems] = await this.prisma.$transaction([
      this.prisma.branch.findMany({
        where,
        orderBy: { [query.sortBy ?? 'createdAt']: query.sortOrder },
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.branch.count({ where }),
    ]);

    return toPaginatedResponse(items, totalItems, query.page, query.pageSize);
  }

  async findOne(organizationId: string, id: string) {
    const branch = await this.prisma.branch.findFirst({ where: { id, organizationId } });
    if (!branch) {
      throw new NotFoundAppException('Branch', id);
    }
    return branch;
  }

  async create(organizationId: string, actorId: string, dto: CreateBranchDto) {
    this.assertValidTimezone(dto.timezone);

    const existing = await this.prisma.branch.findUnique({
      where: { organizationId_code: { organizationId, code: dto.code.toUpperCase() } },
    });
    if (existing) {
      throw new ConflictAppException(
        'A branch with this code already exists',
        ErrorCode.DUPLICATE_RESOURCE,
      );
    }

    const branch = await this.prisma.branch.create({
      data: { ...dto, code: dto.code.toUpperCase(), organizationId },
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.BRANCH_CREATED,
      entityType: 'Branch',
      entityId: branch.id,
      newValues: { name: branch.name, code: branch.code },
    });

    return branch;
  }

  async update(organizationId: string, actorId: string, id: string, dto: UpdateBranchDto) {
    if (dto.timezone) {
      this.assertValidTimezone(dto.timezone);
    }

    const previous = await this.findOne(organizationId, id);

    if (dto.code && dto.code.toUpperCase() !== previous.code) {
      const existing = await this.prisma.branch.findUnique({
        where: { organizationId_code: { organizationId, code: dto.code.toUpperCase() } },
      });
      if (existing) {
        throw new ConflictAppException(
          'A branch with this code already exists',
          ErrorCode.DUPLICATE_RESOURCE,
        );
      }
    }

    const updated = await this.prisma.branch.update({
      where: { id },
      data: { ...dto, code: dto.code ? dto.code.toUpperCase() : undefined },
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action:
        dto.isActive === false ? AUDIT_ACTIONS.BRANCH_DEACTIVATED : AUDIT_ACTIONS.BRANCH_UPDATED,
      entityType: 'Branch',
      entityId: id,
      previousValues: { name: previous.name, isActive: previous.isActive },
      newValues: { name: updated.name, isActive: updated.isActive },
    });

    return updated;
  }

  private assertValidTimezone(timezone: string): void {
    if (!isValidIanaTimezone(timezone)) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        `"${timezone}" is not a valid IANA timezone`,
      );
    }
  }
}
