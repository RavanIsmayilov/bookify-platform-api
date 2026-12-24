import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { AUDIT_ACTIONS } from '../../common/constants';
import { AppException, NotFoundAppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { isValidIanaTimezone } from '../../common/utils/timezone.util';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from '../audit-logs/audit-log.service';

import { UpdateOrganizationDto } from './dto/update-organization.dto';

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async getOwn(organizationId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });
    if (!organization) {
      throw new NotFoundAppException('Organization', organizationId);
    }
    return organization;
  }

  async updateOwn(organizationId: string, actorId: string, dto: UpdateOrganizationDto) {
    if (dto.timezone && !isValidIanaTimezone(dto.timezone)) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        `"${dto.timezone}" is not a valid IANA timezone`,
      );
    }

    const previous = await this.getOwn(organizationId);

    const updated = await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        name: dto.name,
        timezone: dto.timezone,
        currency: dto.currency?.toUpperCase(),
        bookingPolicy: dto.bookingPolicy as Prisma.InputJsonValue | undefined,
      },
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.ORGANIZATION_UPDATED,
      entityType: 'Organization',
      entityId: organizationId,
      previousValues: {
        name: previous.name,
        timezone: previous.timezone,
        currency: previous.currency,
      },
      newValues: { name: updated.name, timezone: updated.timezone, currency: updated.currency },
    });

    return updated;
  }
}
