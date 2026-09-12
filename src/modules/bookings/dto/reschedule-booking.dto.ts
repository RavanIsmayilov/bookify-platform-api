import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsOptional, IsUUID } from 'class-validator';

export class RescheduleBookingDto {
  @ApiProperty({ description: 'UTC ISO-8601 instant for the new appointment start' })
  @IsDateString()
  newStartAt: string;

  @ApiPropertyOptional({ description: 'Optionally reassign to a different qualified staff member' })
  @IsOptional()
  @IsUUID()
  newStaffId?: string;

  @ApiProperty({ description: 'Optimistic concurrency version read from the booking resource' })
  @IsInt()
  version: number;
}
