import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user.type';

import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { OrganizationsService } from './organizations.service';

@ApiBearerAuth()
@ApiTags('Organizations')
@Controller('organizations/me')
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Get()
  @ApiOperation({ summary: "Get the authenticated user's organization settings" })
  async getOwn(@CurrentUser() user: AuthenticatedUser) {
    return this.organizationsService.getOwn(user.organizationId);
  }

  @Roles(Role.OWNER, Role.ADMIN)
  @Patch()
  @ApiOperation({ summary: 'Update organization settings' })
  async updateOwn(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateOrganizationDto) {
    return this.organizationsService.updateOwn(user.organizationId, user.id, dto);
  }
}
