import { Injectable } from '@nestjs/common';
import { Prisma, Role, User } from '@prisma/client';

import { AUDIT_ACTIONS } from '../../common/constants';
import {
  ConflictAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { toPaginatedResponse } from '../../common/utils/pagination.util';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from '../audit-logs/audit-log.service';
import { PasswordService } from '../auth/password.service';

import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const MANAGEABLE_ROLES_BY_ADMIN: Role[] = [Role.MANAGER, Role.STAFF, Role.ADMIN];

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async list(organizationId: string, query: PaginationQueryDto) {
    const where: Prisma.UserWhereInput = {
      organizationId,
      ...(query.search
        ? {
            OR: [
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, totalItems] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        orderBy: { [query.sortBy ?? 'createdAt']: query.sortOrder },
        skip: query.skip,
        take: query.take,
        select: this.publicSelect(),
      }),
      this.prisma.user.count({ where }),
    ]);

    return toPaginatedResponse(items, totalItems, query.page, query.pageSize);
  }

  async findOne(organizationId: string, id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, organizationId },
      select: this.publicSelect(),
    });
    if (!user) {
      throw new NotFoundAppException('User', id);
    }
    return user;
  }

  async create(organizationId: string, actorId: string, actorRole: Role, dto: CreateUserDto) {
    this.assertCanManageRole(actorRole, dto.role);

    const existing = await this.prisma.user.findUnique({
      where: { organizationId_email: { organizationId, email: dto.email.toLowerCase() } },
    });
    if (existing) {
      throw new ConflictAppException(
        'A user with this email already exists in this organization',
        ErrorCode.DUPLICATE_RESOURCE,
      );
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    const user = await this.prisma.user.create({
      data: {
        organizationId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email.toLowerCase(),
        passwordHash,
        role: dto.role,
      },
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action: AUDIT_ACTIONS.USER_CREATED,
      entityType: 'User',
      entityId: user.id,
      newValues: { email: user.email, role: user.role },
    });

    return this.toPublic(user);
  }

  async update(
    organizationId: string,
    actorId: string,
    actorRole: Role,
    id: string,
    dto: UpdateUserDto,
  ) {
    const target = await this.prisma.user.findFirst({ where: { id, organizationId } });
    if (!target) {
      throw new NotFoundAppException('User', id);
    }

    this.assertCanManageRole(actorRole, target.role);
    if (dto.role) {
      this.assertCanManageRole(actorRole, dto.role);
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        role: dto.role,
        isActive: dto.isActive,
      },
    });

    await this.auditLogService.record({
      organizationId,
      actorId,
      action:
        dto.role && dto.role !== target.role
          ? AUDIT_ACTIONS.USER_ROLE_CHANGED
          : dto.isActive === false
            ? AUDIT_ACTIONS.USER_DEACTIVATED
            : AUDIT_ACTIONS.USER_UPDATED,
      entityType: 'User',
      entityId: id,
      previousValues: { role: target.role, isActive: target.isActive },
      newValues: { role: updated.role, isActive: updated.isActive },
    });

    return this.toPublic(updated);
  }

  private assertCanManageRole(actorRole: Role, targetRole: Role): void {
    if (actorRole === Role.OWNER) {
      return;
    }
    if (actorRole === Role.ADMIN && MANAGEABLE_ROLES_BY_ADMIN.includes(targetRole)) {
      return;
    }
    throw new ForbiddenAppException('You do not have permission to manage a user with this role');
  }

  private publicSelect() {
    return {
      id: true,
      organizationId: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    } satisfies Prisma.UserSelect;
  }

  private toPublic(user: User) {
    const { passwordHash: _passwordHash, ...rest } = user;
    return rest;
  }
}
