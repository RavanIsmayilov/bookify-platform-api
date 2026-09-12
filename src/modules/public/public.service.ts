import { Injectable } from '@nestjs/common';

import { NotFoundAppException } from '../../common/errors/app.exception';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@Injectable()
export class PublicService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrganizationProfile(slug: string) {
    const organization = await this.resolveActiveOrganization(slug);
    return {
      name: organization.name,
      slug: organization.slug,
      timezone: organization.timezone,
      currency: organization.currency,
    };
  }

  async listBranches(slug: string) {
    const organization = await this.resolveActiveOrganization(slug);
    return this.prisma.branch.findMany({
      where: { organizationId: organization.id, isActive: true },
      select: { id: true, name: true, address: true, timezone: true, phone: true },
    });
  }

  async listServices(slug: string, branchId?: string) {
    const organization = await this.resolveActiveOrganization(slug);
    return this.prisma.service.findMany({
      where: {
        organizationId: organization.id,
        isActive: true,
        ...(branchId ? { branchAssignments: { some: { branchId } } } : {}),
      },
      select: {
        id: true,
        name: true,
        description: true,
        durationMinutes: true,
        price: true,
        currency: true,
        color: true,
      },
    });
  }

  async listBookableStaff(slug: string, branchId?: string, serviceId?: string) {
    const organization = await this.resolveActiveOrganization(slug);
    const staff = await this.prisma.staffProfile.findMany({
      where: {
        organizationId: organization.id,
        isBookable: true,
        user: { isActive: true },
        ...(branchId ? { branchAssignments: { some: { branchId } } } : {}),
        ...(serviceId ? { serviceAssignments: { some: { serviceId } } } : {}),
      },
      select: { id: true, displayName: true, description: true },
    });
    return staff;
  }

  async resolveActiveOrganization(slug: string) {
    const organization = await this.prisma.organization.findUnique({ where: { slug } });
    if (!organization || !organization.isActive) {
      throw new NotFoundAppException('Organization', slug);
    }
    return organization;
  }
}
