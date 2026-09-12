import { Module } from '@nestjs/common';

import { FakePaymentProvider } from './fake-payment.provider';
import { PAYMENT_PROVIDER } from './payment-provider.interface';

@Module({
  providers: [{ provide: PAYMENT_PROVIDER, useClass: FakePaymentProvider }],
  exports: [PAYMENT_PROVIDER],
})
export class PaymentsInfraModule {}
