import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { QUEUE_NAMES } from '../../common/constants';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';

import { HoldsController } from './holds.controller';
import { HoldsService } from './holds.service';

@Module({
  imports: [AuditLogsModule, BullModule.registerQueue({ name: QUEUE_NAMES.HOLD_EXPIRY })],
  controllers: [HoldsController],
  providers: [HoldsService],
  exports: [HoldsService],
})
export class HoldsModule {}
