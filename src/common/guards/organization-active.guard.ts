import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Request } from 'express';

import { OrganizationInactiveException } from '../errors/app.exception';
import { NotFoundAppException } from '../errors/app.exception';
import { AuthenticatedUser } from '../types/authenticated-user.type';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@Injectable()
export class OrganizationActiveGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user: AuthenticatedUser }>();
    const user = request.user;

    if (!user) {
      return true;
    }

    const organization = await this.prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { isActive: true },
    });

    if (!organization) {
      throw new NotFoundAppException('Organization', user.organizationId);
    }

    if (!organization.isActive) {
      throw new OrganizationInactiveException();
    }

    return true;
  }
}
