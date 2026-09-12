import { Module } from '@nestjs/common';

import { PaymentsInfraModule } from '../../infrastructure/payments/payments-infra.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { BookingsModule } from '../bookings/bookings.module';
import { NotificationsModule } from '../notifications/notifications.module';

import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [PaymentsInfraModule, AuditLogsModule, NotificationsModule, BookingsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
