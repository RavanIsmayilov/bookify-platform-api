import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { BookingSource } from '@prisma/client';
import { Throttle, seconds } from '@nestjs/throttler';
import { IsOptional, IsUUID } from 'class-validator';

import { Public } from '../../common/decorators/public.decorator';
import { IdempotencyKey } from '../../common/decorators/idempotency-key.decorator';
import { AvailabilityService } from '../availability/availability.service';
import { AvailabilityQueryDto } from '../availability/dto/availability-query.dto';
import { BookingsService } from '../bookings/bookings.service';
import { CreateBookingFromHoldDto } from '../bookings/dto/create-booking-from-hold.dto';
import { CreateHoldDto } from '../holds/dto/create-hold.dto';
import { HoldsService } from '../holds/holds.service';

import { PublicService } from './public.service';

const PUBLIC_THROTTLE = { default: { limit: 30, ttl: seconds(60) } };

class PublicListQueryDto {
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @IsOptional()
  @IsUUID()
  serviceId?: string;
}

@Public()
@Throttle(PUBLIC_THROTTLE)
@ApiTags('Public Booking Flow')
@Controller('public/organizations/:slug')
export class PublicController {
  constructor(
    private readonly publicService: PublicService,
    private readonly availabilityService: AvailabilityService,
    private readonly holdsService: HoldsService,
    private readonly bookingsService: BookingsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get a public organization profile by slug' })
  async getOrganization(@Param('slug') slug: string) {
    return this.publicService.getOrganizationProfile(slug);
  }

  @Get('branches')
  @ApiOperation({ summary: 'List active branches' })
  async listBranches(@Param('slug') slug: string) {
    return this.publicService.listBranches(slug);
  }

  @Get('services')
  @ApiOperation({ summary: 'List active, bookable services' })
  async listServices(@Param('slug') slug: string, @Query() query: PublicListQueryDto) {
    return this.publicService.listServices(slug, query.branchId);
  }

  @Get('staff')
  @ApiOperation({ summary: 'List bookable staff (minimal public profile)' })
  async listStaff(@Param('slug') slug: string, @Query() query: PublicListQueryDto) {
    return this.publicService.listBookableStaff(slug, query.branchId, query.serviceId);
  }

  @Get('availability')
  @ApiOperation({ summary: 'Compute available slots for a service/branch/date range' })
  async getAvailability(@Param('slug') slug: string, @Query() query: AvailabilityQueryDto) {
    const organization = await this.publicService.resolveActiveOrganization(slug);
    return this.availabilityService.getAvailability(organization.id, query);
  }

  @Post('holds')
  @ApiOperation({ summary: 'Create a temporary hold on a slot before confirming a booking' })
  async createHold(
    @Param('slug') slug: string,
    @Body() dto: CreateHoldDto,
    @IdempotencyKey() idempotencyKey?: string,
  ) {
    const organization = await this.publicService.resolveActiveOrganization(slug);
    const hold = await this.holdsService.create(organization.id, dto, idempotencyKey);
    return { token: hold.token, expiresAt: hold.expiresAt, startAt: hold.startAt };
  }

  @Delete('holds/:token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Release a hold the customer no longer wants' })
  async releaseHold(@Param('slug') slug: string, @Param('token') token: string) {
    const organization = await this.publicService.resolveActiveOrganization(slug);
    const hold = await this.holdsService.findByToken(organization.id, token);
    await this.holdsService.release(organization.id, hold.id);
  }

  @Post('bookings/confirm')
  @ApiOperation({ summary: 'Confirm a booking from a valid hold token' })
  async confirmBooking(
    @Param('slug') slug: string,
    @Body() dto: CreateBookingFromHoldDto,
    @IdempotencyKey() idempotencyKey?: string,
  ) {
    const organization = await this.publicService.resolveActiveOrganization(slug);
    const booking = await this.bookingsService.createFromHold(
      organization.id,
      dto,
      BookingSource.CUSTOMER,
      idempotencyKey,
    );

    return {
      bookingNumber: booking.bookingNumber,
      startAt: booking.startAt,
      serviceEndAt: booking.serviceEndAt,
      status: booking.status,
      price: booking.price,
      currency: booking.currency,
    };
  }
}
