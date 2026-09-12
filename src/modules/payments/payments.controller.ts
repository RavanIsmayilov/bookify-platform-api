import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Throttle, seconds } from '@nestjs/throttler';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IdempotencyKey } from '../../common/decorators/idempotency-key.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user.type';

import { CreatePaymentIntentDto } from './dto/create-payment-intent.dto';
import { PaymentWebhookDto } from './dto/payment-webhook.dto';
import { RefundPaymentDto } from './dto/refund-payment.dto';
import { PaymentsService } from './payments.service';

@ApiBearerAuth()
@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get a payment' })
  async findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.paymentsService.findOne(user.organizationId, id);
  }

  @Post('intents')
  @ApiOperation({ summary: 'Create a payment intent for a booking' })
  async createIntent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePaymentIntentDto,
    @IdempotencyKey() idempotencyKey?: string,
  ) {
    return this.paymentsService.createIntent(user.organizationId, user.id, dto, idempotencyKey);
  }

  @Post(':id/simulate-success')
  @ApiOperation({ summary: '[Dev] Simulate a successful payment webhook for this payment' })
  async simulateSuccess(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.paymentsService.simulateSuccess(user.organizationId, id);
  }

  @Post(':id/simulate-failure')
  @ApiOperation({ summary: '[Dev] Simulate a failed payment webhook for this payment' })
  async simulateFailure(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.paymentsService.simulateFailure(user.organizationId, id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.MANAGER)
  @Post(':id/refund')
  @ApiOperation({ summary: 'Refund a payment fully or partially' })
  async refund(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RefundPaymentDto,
  ) {
    return this.paymentsService.refund(user.organizationId, user.id, id, dto);
  }

  @Public()
  @Throttle({ default: { limit: 60, ttl: seconds(60) } })
  @Post('webhook')
  @ApiOperation({ summary: 'Payment provider webhook endpoint (signature-verified)' })
  async webhook(@Body() dto: PaymentWebhookDto) {
    return this.paymentsService.handleWebhook(dto);
  }
}
