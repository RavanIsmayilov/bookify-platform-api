import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { AUDIT_ACTIONS } from '../../common/constants';
import { AppException, NotFoundAppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { toPaginatedResponse } from '../../common/utils/pagination.util';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from '../audit-logs/audit-log.service';

import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async list(
    organizationId: string,
    query: PaginationQueryDto & { branchId?: string; isActive?: boolean },
  ) {
    const where: Prisma.ServiceWhereInput = {
      organizationId,
      isActive: query.isActive,
      ...(query.branchId ? { branchAssignments: { some: { branchId: query.branchId } } } : {}),
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
    };

    const [items, totalItems] = await this.prisma.$transaction([
      this.prisma.service.findMany({
        where,
        orderBy: { [query.sortBy ?? 'createdAt']: query.sortOrder },
        skip: query.skip,
        take: query.take,
        include: { branchAssignments: { select: { branchId: true } } },
      }),
      this.prisma.service.count({ where }),
    ]);

    return toPaginatedResponse(items, totalItems, query.page, query.pageSize);
  }

  async findOne(organizationId: string, id: string) {
    const service = await this.prisma.service.findFirst({
      where: { id, organizationId },
      include: { branchAssignments: { select: { branchId: true } } },
    });
    if (!service) {
      throw new NotFoundAppException('Service', id);
    }
    return service;
  }

  async create(organizationId: string, actorId: string, dto: CreateServiceDto) {
    await this.assertBranchesBelongToOrg(organizationId, dto.branchIds);

    const service = await this.prisma.service.create({
      data: {
        organizationId,
        name: dto.name,
        description: dto.description,
        durationMinutes: dto.durationMinutes,
        bufferBeforeMinutes: dto.bufferBeforeMinutes,
        bufferAfterMinutes: dto.bufferAfterMinutes,
        price: dto.price,
        currency: dto.currency.toUpperCase(),
        color: dto.color,
        branchAssignments: dto.branchIds
          ? { create: dto.branchIds.map((branchId) => ({ branchId })) }
          : undefined,
      },
      include: { branchAssignments: true },
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.SERVICE_CREATED,
      entityType: 'Service',
      entityId: service.id,
      newValues: { name: service.name, durationMinutes: service.durationMinutes },
    });

    return service;
  }

  async update(organizationId: string, actorId: string, id: string, dto: UpdateServiceDto) {
    const previous = await this.findOne(organizationId, id);
    await this.assertBranchesBelongToOrg(organizationId, dto.branchIds);

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.branchIds) {
        await tx.serviceBranchAssignment.deleteMany({ where: { serviceId: id } });
        await tx.serviceBranchAssignment.createMany({
          data: dto.branchIds.map((branchId) => ({ serviceId: id, branchId })),
        });
      }

      return tx.service.update({
        where: { id },
        data: {
          name: dto.name,
          description: dto.description,
          durationMinutes: dto.durationMinutes,
          bufferBeforeMinutes: dto.bufferBeforeMinutes,
          bufferAfterMinutes: dto.bufferAfterMinutes,
          price: dto.price,
          currency: dto.currency?.toUpperCase(),
          color: dto.color,
          isActive: dto.isActive,
        },
        include: { branchAssignments: true },
      });
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action:
        dto.isActive === false ? AUDIT_ACTIONS.SERVICE_DEACTIVATED : AUDIT_ACTIONS.SERVICE_UPDATED,
      entityType: 'Service',
      entityId: id,
      previousValues: { name: previous.name, isActive: previous.isActive },
      newValues: { name: updated.name, isActive: updated.isActive },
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
}
