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
import { toPaginatedResponse } from '../../common/utils/pagination.util';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from '../audit-logs/audit-log.service';

import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';

const staffInclude = {
  branchAssignments: { select: { branchId: true } },
  serviceAssignments: {
    select: { serviceId: true, priceOverride: true, durationOverrideMinutes: true },
  },
  user: { select: { firstName: true, lastName: true, email: true, isActive: true } },
} satisfies Prisma.StaffProfileInclude;

@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async list(
    organizationId: string,
    query: PaginationQueryDto & { branchId?: string; serviceId?: string },
  ) {
    const where: Prisma.StaffProfileWhereInput = {
      organizationId,
      ...(query.branchId ? { branchAssignments: { some: { branchId: query.branchId } } } : {}),
      ...(query.serviceId ? { serviceAssignments: { some: { serviceId: query.serviceId } } } : {}),
      ...(query.search ? { displayName: { contains: query.search, mode: 'insensitive' } } : {}),
    };

    const [items, totalItems] = await this.prisma.$transaction([
      this.prisma.staffProfile.findMany({
        where,
        orderBy: { [query.sortBy ?? 'createdAt']: query.sortOrder },
        skip: query.skip,
        take: query.take,
        include: staffInclude,
      }),
      this.prisma.staffProfile.count({ where }),
    ]);

    return toPaginatedResponse(items, totalItems, query.page, query.pageSize);
  }

  async findOne(organizationId: string, id: string) {
    const staff = await this.prisma.staffProfile.findFirst({
      where: { id, organizationId },
      include: staffInclude,
    });
    if (!staff) {
      throw new NotFoundAppException('StaffProfile', id);
    }
    return staff;
  }

  async create(organizationId: string, actorId: string, dto: CreateStaffDto) {
    const user = await this.prisma.user.findFirst({ where: { id: dto.userId, organizationId } });
    if (!user) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        'userId does not belong to this organization',
      );
    }

    const existingProfile = await this.prisma.staffProfile.findUnique({
      where: { userId: dto.userId },
    });
    if (existingProfile) {
      throw new ConflictAppException(
        'This user already has a staff profile',
        ErrorCode.DUPLICATE_RESOURCE,
      );
    }

    await this.assertBranchesBelongToOrg(organizationId, dto.branchIds);
    await this.assertServicesBelongToOrg(
      organizationId,
      dto.services?.map((s) => s.serviceId),
    );

    const staff = await this.prisma.staffProfile.create({
      data: {
        organizationId,
        userId: dto.userId,
        displayName: dto.displayName,
        description: dto.description,
        isBookable: dto.isBookable,
        branchAssignments: dto.branchIds
          ? { create: dto.branchIds.map((branchId) => ({ branchId })) }
          : undefined,
        serviceAssignments: dto.services
          ? {
              create: dto.services.map((s) => ({
                serviceId: s.serviceId,
                priceOverride: s.priceOverride,
                durationOverrideMinutes: s.durationOverrideMinutes,
              })),
            }
          : undefined,
      },
      include: staffInclude,
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.STAFF_CREATED,
      entityType: 'StaffProfile',
      entityId: staff.id,
      newValues: { displayName: staff.displayName },
    });

    return staff;
  }

  async update(organizationId: string, actorId: string, id: string, dto: UpdateStaffDto) {
    const previous = await this.findOne(organizationId, id);
    await this.assertBranchesBelongToOrg(organizationId, dto.branchIds);
    await this.assertServicesBelongToOrg(
      organizationId,
      dto.services?.map((s) => s.serviceId),
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.branchIds) {
        await tx.staffBranchAssignment.deleteMany({ where: { staffId: id } });
        await tx.staffBranchAssignment.createMany({
          data: dto.branchIds.map((branchId) => ({ staffId: id, branchId })),
        });
      }

      if (dto.services) {
        await tx.staffServiceAssignment.deleteMany({ where: { staffId: id } });
        await tx.staffServiceAssignment.createMany({
          data: dto.services.map((s) => ({
            staffId: id,
            serviceId: s.serviceId,
            priceOverride: s.priceOverride,
            durationOverrideMinutes: s.durationOverrideMinutes,
          })),
        });
      }

      return tx.staffProfile.update({
        where: { id },
        data: {
          displayName: dto.displayName,
          description: dto.description,
          isBookable: dto.isBookable,
        },
        include: staffInclude,
      });
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.STAFF_UPDATED,
      entityType: 'StaffProfile',
      entityId: id,
      previousValues: { displayName: previous.displayName, isBookable: previous.isBookable },
      newValues: { displayName: updated.displayName, isBookable: updated.isBookable },
    });

    return updated;
  }

  private async assertBranchesBelongToOrg(
    organizationId: string,
    branchIds?: string[],
  ): Promise<void> {
    if (!branchIds || branchIds.length === 0) return;
    const count = await this.prisma.branch.count({
      where: { id: { in: branchIds }, organizationId },
    });
    if (count !== branchIds.length) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        'One or more branchIds do not belong to this organization',
      );
    }
  }

  private async assertServicesBelongToOrg(
    organizationId: string,
    serviceIds?: string[],
  ): Promise<void> {
    if (!serviceIds || serviceIds.length === 0) return;
    const count = await this.prisma.service.count({
      where: { id: { in: serviceIds }, organizationId },
    });
    if (count !== serviceIds.length) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        'One or more serviceIds do not belong to this organization',
      );
    }
  }
}
