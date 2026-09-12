import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ScheduleExceptionType } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateScheduleExceptionDto {
  @ApiPropertyOptional({ description: 'Required for staff-scoped exception types' })
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @ApiPropertyOptional({ description: 'Required for branch/organization-scoped exception types' })
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiProperty({ enum: ScheduleExceptionType, enumName: 'ScheduleExceptionType' })
  @IsEnum(ScheduleExceptionType)
  type: ScheduleExceptionType;

  @ApiProperty({ description: 'UTC ISO-8601 instant' })
  @IsDateString()
  startAt: string;

  @ApiProperty({ description: 'UTC ISO-8601 instant' })
  @IsDateString()
  endAt: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
