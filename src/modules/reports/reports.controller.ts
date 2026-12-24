import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user.type';

import { DateRangeQueryDto } from './dto/date-range-query.dto';
import { ReportsService } from './reports.service';

class TrendsQueryDto extends DateRangeQueryDto {
  @IsOptional()
  @IsIn(['day', 'week', 'month'])
  granularity: 'day' | 'week' | 'month' = 'day';

  @IsOptional()
  @IsString()
  timezone?: string;
}

class PageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize = 20;
}

@ApiBearerAuth()
@ApiTags('Reports')
@Roles(Role.OWNER, Role.ADMIN, Role.MANAGER)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('bookings-by-status')
  @ApiOperation({ summary: 'Booking counts grouped by status' })
  async bookingsByStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Query() range: DateRangeQueryDto,
  ) {
    return this.reportsService.bookingsByStatus(user.organizationId, range);
  }

  @Get('bookings-by-branch')
  @ApiOperation({ summary: 'Booking counts grouped by branch' })
  async bookingsByBranch(
    @CurrentUser() user: AuthenticatedUser,
    @Query() range: DateRangeQueryDto,
  ) {
    return this.reportsService.bookingsByBranch(user.organizationId, range);
  }

  @Get('bookings-by-staff')
  @ApiOperation({ summary: 'Booking counts grouped by staff member' })
  async bookingsByStaff(@CurrentUser() user: AuthenticatedUser, @Query() range: DateRangeQueryDto) {
    return this.reportsService.bookingsByStaff(user.organizationId, range);
  }

  @Get('bookings-by-service')
  @ApiOperation({ summary: 'Booking counts grouped by service' })
  async bookingsByService(
    @CurrentUser() user: AuthenticatedUser,
    @Query() range: DateRangeQueryDto,
  ) {
    return this.reportsService.bookingsByService(user.organizationId, range);
  }

  @Get('service-popularity')
  @ApiOperation({ summary: 'Service popularity ranking' })
  async servicePopularity(
    @CurrentUser() user: AuthenticatedUser,
    @Query() range: DateRangeQueryDto,
  ) {
    return this.reportsService.servicePopularity(user.organizationId, range);
  }

  @Get('trends')
  @ApiOperation({ summary: 'Timezone-aware booking trends (day/week/month buckets)' })
  async trends(@CurrentUser() user: AuthenticatedUser, @Query() query: TrendsQueryDto) {
    return this.reportsService.trends(
      user.organizationId,
      query,
      query.granularity,
      query.timezone ?? 'UTC',
    );
  }

  @Get('cancellation-rate')
  @ApiOperation({ summary: 'Cancellation rate over a date range' })
  async cancellationRate(
    @CurrentUser() user: AuthenticatedUser,
    @Query() range: DateRangeQueryDto,
  ) {
    return this.reportsService.cancellationRate(user.organizationId, range);
  }

  @Get('no-show-rate')
  @ApiOperation({ summary: 'No-show rate over a date range' })
  async noShowRate(@CurrentUser() user: AuthenticatedUser, @Query() range: DateRangeQueryDto) {
    return this.reportsService.noShowRate(user.organizationId, range);
  }

  @Get('staff-utilization')
  @ApiOperation({ summary: 'Staff utilization (booking count and revenue) over a date range' })
  async staffUtilization(
    @CurrentUser() user: AuthenticatedUser,
    @Query() range: DateRangeQueryDto,
  ) {
    return this.reportsService.staffUtilization(user.organizationId, range);
  }

  @Get('busiest-hours')
  @ApiOperation({ summary: 'Busiest hours of the day' })
  async busiestHours(@CurrentUser() user: AuthenticatedUser, @Query() query: TrendsQueryDto) {
    return this.reportsService.busiestHours(user.organizationId, query, query.timezone ?? 'UTC');
  }

  @Get('revenue')
  @ApiOperation({ summary: 'Revenue summary over a date range' })
  async revenue(@CurrentUser() user: AuthenticatedUser, @Query() range: DateRangeQueryDto) {
    return this.reportsService.revenue(user.organizationId, range);
  }

  @Get('payment-status-summary')
  @ApiOperation({ summary: 'Payment counts and totals grouped by status' })
  async paymentStatusSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Query() range: DateRangeQueryDto,
  ) {
    return this.reportsService.paymentStatusSummary(user.organizationId, range);
  }

  @Get('upcoming-bookings')
  @ApiOperation({ summary: 'Upcoming pending/confirmed bookings' })
  async upcomingBookings(@CurrentUser() user: AuthenticatedUser, @Query() query: PageQueryDto) {
    const { items, totalItems } = await this.reportsService.upcomingBookings(
      user.organizationId,
      query.page,
      query.pageSize,
    );
    return { data: items, meta: { page: query.page, pageSize: query.pageSize, totalItems } };
  }

  @Get('expiring-holds')
  @ApiOperation({ summary: 'Active holds that will expire soon' })
  async expiringHolds(@CurrentUser() user: AuthenticatedUser, @Query() query: PageQueryDto) {
    const { items, totalItems } = await this.reportsService.expiringHolds(
      user.organizationId,
      query.page,
      query.pageSize,
    );
    return { data: items, meta: { page: query.page, pageSize: query.pageSize, totalItems } };
  }

  @Get('export/bookings.csv')
  @ApiOperation({ summary: 'Export bookings within a date range as CSV' })
  async exportBookingsCsv(
    @CurrentUser() user: AuthenticatedUser,
    @Query() range: DateRangeQueryDto,
    @Res() res: Response,
  ) {
    const csv = await this.reportsService.exportBookingsCsv(user.organizationId, range);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="bookings.csv"');
    res.send(csv);
  }
}
