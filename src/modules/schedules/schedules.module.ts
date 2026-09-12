import { Module } from '@nestjs/common';

import { AuditLogsModule } from '../audit-logs/audit-logs.module';

import { ScheduleExceptionsService } from './schedule-exceptions.service';
import { SchedulesController } from './schedules.controller';
import { WeeklySchedulesService } from './weekly-schedules.service';

@Module({
  imports: [AuditLogsModule],
  controllers: [SchedulesController],
  providers: [WeeklySchedulesService, ScheduleExceptionsService],
  exports: [WeeklySchedulesService, ScheduleExceptionsService],
})
export class SchedulesModule {}
