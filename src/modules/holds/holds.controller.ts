import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IdempotencyKey } from '../../common/decorators/idempotency-key.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user.type';

import { CreateHoldDto } from './dto/create-hold.dto';
import { HoldsService } from './holds.service';

@ApiBearerAuth()
@ApiTags('Booking Holds')
@Controller('holds')
export class HoldsController {
  constructor(private readonly holdsService: HoldsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a temporary booking hold on a staff member/slot' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateHoldDto,
    @IdempotencyKey() idempotencyKey?: string,
  ) {
    return this.holdsService.create(user.organizationId, dto, idempotencyKey, user.id);
  }

  @Get(':token')
  @ApiOperation({ summary: 'Get a hold by its token' })
  async findOne(@CurrentUser() user: AuthenticatedUser, @Param('token') token: string) {
    return this.holdsService.findByToken(user.organizationId, token);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Manually release an active hold' })
  async release(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    await this.holdsService.release(user.organizationId, id, user.id);
  }
}
