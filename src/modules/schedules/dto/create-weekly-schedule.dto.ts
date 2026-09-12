import { ApiProperty } from '@nestjs/swagger';
import { DayOfWeek } from '@prisma/client';
import { IsDateString, IsEnum, IsMilitaryTime, IsOptional, IsUUID } from 'class-validator';

export class CreateWeeklyScheduleDto {
  @ApiProperty()
  @IsUUID()
  staffId: string;

  @ApiProperty()
  @IsUUID()
  branchId: string;

  @ApiProperty({ enum: DayOfWeek, enumName: 'DayOfWeek' })
  @IsEnum(DayOfWeek)
  dayOfWeek: DayOfWeek;

  @ApiProperty({ example: '09:00' })
  @IsMilitaryTime()
  startLocalTime: string;

  @ApiProperty({ example: '17:00' })
  @IsMilitaryTime()
  endLocalTime: string;

  @ApiProperty({ example: '2026-01-01' })
  @IsDateString()
  effectiveFrom: string;

  @ApiProperty({ example: '2026-12-31', required: false })
  @IsOptional()
  @IsDateString()
  effectiveUntil?: string;
}
