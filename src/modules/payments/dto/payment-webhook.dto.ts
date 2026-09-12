import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsObject, IsString } from 'class-validator';

export class PaymentWebhookDto {
  @ApiProperty()
  @IsString()
  eventId: string;

  @ApiProperty({ enum: ['payment.succeeded', 'payment.failed', 'payment.refunded'] })
  @IsIn(['payment.succeeded', 'payment.failed', 'payment.refunded'])
  type: 'payment.succeeded' | 'payment.failed' | 'payment.refunded';

  @ApiProperty()
  @IsString()
  providerReference: string;

  @ApiProperty()
  @IsObject()
  payload: Record<string, unknown>;

  @ApiProperty()
  @IsString()
  signature: string;
}
