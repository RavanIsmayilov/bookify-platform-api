import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class AvailabilityQueryDto {
  @ApiProperty()
  @IsUUID()
  branchId: string;

  @ApiProperty()
  @IsUUID()
  serviceId: string;

  @ApiPropertyOptional({ description: 'Restrict to a single staff member' })
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @ApiProperty({ example: '2026-01-05' })
  @IsDateString()
  dateFrom: string;

  @ApiProperty({ example: '2026-01-11' })
  @IsDateString()
  dateTo: string;

  @ApiPropertyOptional({
    description: 'IANA timezone for grouping dates; defaults to the branch timezone',
  })
  @IsOptional()
  @IsString()
  timezone?: string;
}
