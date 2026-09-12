import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/types/authenticated-user.type';

import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { CustomersService } from './customers.service';

@ApiBearerAuth()
@ApiTags('Customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  @ApiOperation({ summary: 'List customers' })
  async list(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationQueryDto) {
    return this.customersService.list(user.organizationId, user.role, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single customer' })
  async findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.customersService.findOne(user.organizationId, user.role, id);
  }

  @Get(':id/bookings')
  @ApiOperation({ summary: "Get a customer's booking history" })
  async bookingHistory(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.customersService.findBookingHistory(user.organizationId, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a customer' })
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCustomerDto) {
    return this.customersService.create(user.organizationId, user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a customer' })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateCustomerDto,
  ) {
    return this.customersService.update(user.organizationId, user.id, id, dto);
  }
}
