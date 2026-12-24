import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsOptional, IsUUID } from 'class-validator';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user.type';

import { CreateScheduleExceptionDto } from './dto/create-schedule-exception.dto';
import { CreateWeeklyScheduleDto } from './dto/create-weekly-schedule.dto';
import { ScheduleExceptionsService } from './schedule-exceptions.service';
import { WeeklySchedulesService } from './weekly-schedules.service';

class ScheduleFilterQueryDto {
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @IsOptional()
  @IsUUID()
  branchId?: string;
}

@ApiBearerAuth()
@ApiTags('Schedules')
@Roles(Role.OWNER, Role.ADMIN, Role.MANAGER)
@Controller()
export class SchedulesController {
  constructor(
    private readonly weeklySchedulesService: WeeklySchedulesService,
    private readonly scheduleExceptionsService: ScheduleExceptionsService,
  ) {}

  @Get('schedules/weekly')
  @ApiOperation({ summary: 'List recurring weekly schedules' })
  async listWeekly(@CurrentUser() user: AuthenticatedUser, @Query() query: ScheduleFilterQueryDto) {
    return this.weeklySchedulesService.list(user.organizationId, query.staffId, query.branchId);
  }

  @Post('schedules/weekly')
  @ApiOperation({ summary: 'Create a recurring weekly schedule interval' })
  async createWeekly(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateWeeklyScheduleDto) {
    return this.weeklySchedulesService.create(user.organizationId, user.id, dto);
  }

  @Delete('schedules/weekly/:id')
  @ApiOperation({ summary: 'Delete a recurring weekly schedule interval' })
  async removeWeekly(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    await this.weeklySchedulesService.remove(user.organizationId, user.id, id);
  }

  @Get('schedules/exceptions')
  @ApiOperation({
    summary: 'List schedule exceptions (days off, breaks, vacations, closures, holidays)',
  })
  async listExceptions(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ScheduleFilterQueryDto,
  ) {
    return this.scheduleExceptionsService.list(user.organizationId, query.staffId, query.branchId);
  }

  @Post('schedules/exceptions')
  @ApiOperation({ summary: 'Create a schedule exception' })
  async createException(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateScheduleExceptionDto,
  ) {
    return this.scheduleExceptionsService.create(user.organizationId, user.id, dto);
  }

  @Delete('schedules/exceptions/:id')
  @ApiOperation({ summary: 'Delete a schedule exception' })
  async removeException(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    await this.scheduleExceptionsService.remove(user.organizationId, user.id, id);
  }
}
