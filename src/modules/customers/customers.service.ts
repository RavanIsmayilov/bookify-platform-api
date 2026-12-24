import { Injectable } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';

import { AUDIT_ACTIONS } from '../../common/constants';
import { ConflictAppException, NotFoundAppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { normalizeEmail, normalizePhone } from '../../common/utils/normalize.util';
import { toPaginatedResponse } from '../../common/utils/pagination.util';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from '../audit-logs/audit-log.service';

import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

const ROLES_ALLOWED_TO_SEE_NOTES: Role[] = [Role.OWNER, Role.ADMIN, Role.MANAGER];

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async list(organizationId: string, viewerRole: Role, query: PaginationQueryDto) {
    const where: Prisma.CustomerWhereInput = {
      organizationId,
      ...(query.search
        ? {
            OR: [
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
              { normalizedEmail: { contains: query.search.toLowerCase() } },
              { normalizedPhone: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [items, totalItems] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        orderBy: { [query.sortBy ?? 'createdAt']: query.sortOrder },
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.customer.count({ where }),
    ]);

    const shaped = items.map((customer) => this.shapeForViewer(customer, viewerRole));
    return toPaginatedResponse(shaped, totalItems, query.page, query.pageSize);
  }

  async findOne(organizationId: string, viewerRole: Role, id: string) {
    const customer = await this.prisma.customer.findFirst({ where: { id, organizationId } });
    if (!customer) {
      throw new NotFoundAppException('Customer', id);
    }
    return this.shapeForViewer(customer, viewerRole);
  }

  async findBookingHistory(organizationId: string, id: string) {
    await this.assertExists(organizationId, id);
    return this.prisma.booking.findMany({
      where: { organizationId, customerId: id },
      orderBy: { startAt: 'desc' },
      select: {
        id: true,
        bookingNumber: true,
        startAt: true,
        serviceEndAt: true,
        status: true,
        price: true,
        currency: true,
        service: { select: { name: true } },
        staff: { select: { displayName: true } },
        branch: { select: { name: true } },
      },
    });
  }

  async create(organizationId: string, actorId: string, dto: CreateCustomerDto) {
    const normalizedEmail = normalizeEmail(dto.email);
    const normalizedPhone = normalizePhone(dto.phone);

    if (normalizedEmail) {
      const existing = await this.prisma.customer.findUnique({
        where: { organizationId_normalizedEmail: { organizationId, normalizedEmail } },
      });
      if (existing) {
        throw new ConflictAppException(
          'A customer with this email already exists',
          ErrorCode.DUPLICATE_RESOURCE,
        );
      }
    }

    const customer = await this.prisma.customer.create({
      data: {
        organizationId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        normalizedEmail,
        phone: dto.phone,
        normalizedPhone,
        notes: dto.notes,
      },
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.CUSTOMER_CREATED,
      entityType: 'Customer',
      entityId: customer.id,
      newValues: { firstName: customer.firstName, lastName: customer.lastName },
    });

    return customer;
  }

  async update(organizationId: string, actorId: string, id: string, dto: UpdateCustomerDto) {
    const previous = await this.assertExists(organizationId, id);
    const normalizedEmail = dto.email !== undefined ? normalizeEmail(dto.email) : undefined;
    const normalizedPhone = dto.phone !== undefined ? normalizePhone(dto.phone) : undefined;

    if (normalizedEmail && normalizedEmail !== previous.normalizedEmail) {
      const existing = await this.prisma.customer.findUnique({
        where: { organizationId_normalizedEmail: { organizationId, normalizedEmail } },
      });
      if (existing) {
        throw new ConflictAppException(
          'A customer with this email already exists',
          ErrorCode.DUPLICATE_RESOURCE,
        );
      }
    }

    const updated = await this.prisma.customer.update({
      where: { id },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        normalizedEmail,
        phone: dto.phone,
        normalizedPhone,
        notes: dto.notes,
      },
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.CUSTOMER_UPDATED,
      entityType: 'Customer',
      entityId: id,
      previousValues: { firstName: previous.firstName, lastName: previous.lastName },
      newValues: { firstName: updated.firstName, lastName: updated.lastName },
    });

    return updated;
  }

  private async assertExists(organizationId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({ where: { id, organizationId } });
    if (!customer) {
      throw new NotFoundAppException('Customer', id);
    }
    return customer;
  }

  private shapeForViewer<T extends { notes: string | null }>(customer: T, viewerRole: Role): T {
    if (ROLES_ALLOWED_TO_SEE_NOTES.includes(viewerRole)) {
      return customer;
    }
    return { ...customer, notes: null };
  }
}
