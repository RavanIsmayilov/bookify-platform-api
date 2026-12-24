import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IdempotencyKey } from '../../common/decorators/idempotency-key.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user.type';

import { BookingsService } from './bookings.service';
import { BookingQueryDto } from './dto/booking-query.dto';
import { CancelBookingDto } from './dto/cancel-booking.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';

@ApiBearerAuth()
@ApiTags('Bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  @ApiOperation({ summary: 'List bookings' })
  async list(@CurrentUser() user: AuthenticatedUser, @Query() query: BookingQueryDto) {
    return this.bookingsService.list(user.organizationId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single booking with its lifecycle history' })
  async findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.bookingsService.findOne(user.organizationId, id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.MANAGER, Role.STAFF)
  @Post()
  @ApiOperation({
    summary: 'Create a booking directly (staff/admin booking on behalf of a customer)',
  })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBookingDto,
    @IdempotencyKey() idempotencyKey?: string,
  ) {
    return this.bookingsService.createDirect(user.organizationId, user.id, dto, idempotencyKey);
  }

  @Patch(':id/confirm')
  @ApiOperation({ summary: 'Confirm a pending booking' })
  async confirm(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.bookingsService.confirm(user.organizationId, user.id, id);
  }

  @Patch(':id/check-in')
  @ApiOperation({ summary: 'Check the customer in for their appointment' })
  async checkIn(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.bookingsService.checkIn(user.organizationId, user.id, id);
  }

  @Patch(':id/start')
  @ApiOperation({ summary: 'Mark the appointment as in progress' })
  async start(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.bookingsService.start(user.organizationId, user.id, id);
  }

  @Patch(':id/complete')
  @ApiOperation({ summary: 'Mark the appointment as completed' })
  async complete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.bookingsService.complete(user.organizationId, user.id, id);
  }

  @Patch(':id/no-show')
  @ApiOperation({ summary: 'Mark the customer as a no-show' })
  async noShow(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.bookingsService.markNoShow(user.organizationId, user.id, id);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel a booking' })
  async cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CancelBookingDto,
  ) {
    return this.bookingsService.cancel(user.organizationId, user.id, id, dto);
  }

  @Patch(':id/reschedule')
  @ApiOperation({ summary: 'Reschedule a booking to a new time and/or staff member' })
  async reschedule(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RescheduleBookingDto,
  ) {
    return this.bookingsService.reschedule(user.organizationId, user.id, id, dto);
  }
}
